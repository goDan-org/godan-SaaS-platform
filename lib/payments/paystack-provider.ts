/**
 * Paystack payment adapter.
 *
 * Uses the hosted Transaction API. Secret keys stay server-side; the adapter
 * verifies references with Paystack before a payment can be fulfilled and
 * verifies webhook signatures over the exact raw request body.
 *
 * Recurring subscription lifecycle and tenant subaccount onboarding are
 * deliberately capability-gated for a later migration step; do not advertise
 * native recurring billing until the app has persisted Paystack authorization
 * codes and subscription tokens safely.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type {
  IPaymentProvider,
  PaymentProvider,
  PaymentProduct,
  PaymentPrice,
  CreateProductParams,
  CreatePriceParams,
  UpdateProductParams,
  UpdatePriceParams,
  ProviderCapabilities,
  CreateCheckoutParams,
  CheckoutSession,
  RefundParams,
  NormalizedBillingEvent,
  Currency,
} from './types'

const API_BASE = 'https://api.paystack.co'
const PAYSTACK_CURRENCIES = new Set(['KES', 'NGN', 'GHS', 'ZAR', 'USD'])
const MINOR_UNIT = 100

type PaystackResponse<T> = { status: boolean; message?: string; data: T }

function safeEqualHex(left: string, right: string): boolean {
  if (!/^[a-f0-9]+$/i.test(left) || !/^[a-f0-9]+$/i.test(right)) return false
  const a = Buffer.from(left, 'hex')
  const b = Buffer.from(right, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

function currencyCode(value: string): string {
  const code = value.toUpperCase()
  if (!PAYSTACK_CURRENCIES.has(code)) {
    throw new Error(`Paystack does not support ${code}. Supported currencies: KES, NGN, GHS, ZAR, USD.`)
  }
  return code
}

export class PaystackPaymentProvider implements IPaymentProvider {
  readonly provider: PaymentProvider = 'paystack'
  readonly capabilities: ProviderCapabilities = {
    supportsNativeSubscriptions: false,
    emitsRenewalWebhooks: false,
    supportsHostedCheckout: true,
    supportsPlatformBillingCheckout: false, // school subscription billing stays on PayPal until recurring Paystack support is wired end-to-end
    supportsPlatformFeePayNow: false, // fee-pay-now needs its own verified settlement path
    supportsRefunds: true,
    isMerchantOfRecord: false,
    selfManagedPeriod: true,
    createsCatalog: false,
    supportsPlanChange: false,
    supportsCustomerPortal: false,
    supportsProrationPreview: false,
    supportsScheduledCancellation: false,
    bearsPlatformFee: true,
    settlesToPlatformAccount: true,
    requiresConnectedAccount: false,
  }

  constructor(
    private readonly secretKey: string,
    private readonly webhookSecret: string = secretKey,
  ) {
    if (!secretKey) throw new Error('PAYSTACK_SECRET_KEY is required')
  }

  convertAmount(amount: number, fromUnit: 'base' | 'major'): number {
    return fromUnit === 'major' ? Math.round(amount * MINOR_UNIT) : amount / MINOR_UNIT
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    })
    const payload = (await response.json()) as PaystackResponse<T>
    if (!response.ok || !payload.status) {
      throw new Error(payload.message || `Paystack request failed (HTTP ${response.status})`)
    }
    return payload.data
  }

  async createProduct(params: CreateProductParams): Promise<PaymentProduct> {
    return {
      id: `paystack_product_${crypto.randomUUID()}`,
      name: params.name,
      description: params.description,
      amount: 0,
      currency: 'kes' as Currency,
      metadata: params.metadata,
    }
  }

  async updateProduct(productId: string, params: UpdateProductParams): Promise<PaymentProduct> {
    return { id: productId, name: params.name ?? productId, description: params.description ?? '', amount: 0, currency: 'kes' as Currency, metadata: params.metadata }
  }

  async getProduct(productId: string): Promise<PaymentProduct> {
    return { id: productId, name: productId, description: '', amount: 0, currency: 'kes' as Currency }
  }

  async archiveProduct(_productId: string): Promise<void> {}
  async restoreProduct(_productId: string): Promise<void> {}

  async createPrice(params: CreatePriceParams): Promise<PaymentPrice> {
    return {
      id: `paystack_price_${crypto.randomUUID()}`,
      productId: params.productId,
      amount: params.amount,
      currency: params.currency,
      type: params.type,
      interval: params.interval,
      metadata: params.metadata,
    }
  }

  async updatePrice(priceId: string, _params: UpdatePriceParams): Promise<PaymentPrice> {
    throw new Error(`Paystack price ${priceId} is an app-side price and cannot be updated remotely.`)
  }

  async getPrice(priceId: string): Promise<PaymentPrice> {
    throw new Error(`Paystack price ${priceId} must be loaded from GODAN's database.`)
  }

  async archivePrice(_priceId: string): Promise<void> {}
  
  async createCheckoutSession(params: CreateCheckoutParams): Promise<CheckoutSession> {
    // Plan purchases use a one-time charge and GODAN-managed access period in this first phase.
    // PayPal remains the rail for automatic recurring subscriptions until Paystack
    // authorization-code persistence and renewal lifecycle handling are complete.
    const email = params.metadata?.email
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid customer email is required to initialize a Paystack checkout.')
    }
    const amount = Math.round(params.amount)
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error('Paystack checkout amount must be a positive integer in the currency minor unit.')
    }
    const currency = currencyCode(params.currency)
    const baseUrl = (params.baseUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
    const callbackUrl = params.successUrl || `${baseUrl}/checkout/success`
    const data = await this.request<{ authorization_url: string; access_code: string; reference: string }>('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email,
        amount,
        currency,
        reference: params.reference,
        callback_url: callbackUrl,
        metadata: {
          ...params.metadata,
          godan_reference: params.reference,
          cancel_action: params.cancelUrl || baseUrl,
          line_item_name: params.lineItemName,
        },
      }),
    })
    return {
      kind: 'redirect',
      url: data.authorization_url,
      reference: params.reference,
      providerRef: data.reference,
    }
  }

  async verifyTransaction(reference: string): Promise<{ status: string; amount: number; currency: string; reference: string; metadata?: Record<string, unknown> }> {
    const data = await this.request<{ status: string; amount: number; currency: string; reference: string; metadata?: Record<string, unknown> }>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    )
    if (data.reference !== reference || data.status !== 'success') {
      throw new Error('Paystack transaction is not successful or its reference does not match.')
    }
    return data
  }

  async verifyWebhook(rawBody: string, headers: Record<string, string>): Promise<boolean> {
    const header = (name: string) =>
      Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1]

    // Current signing-secret format: HMAC of timestamp + '.' + exact raw body.
    const modernSignature = header('paystack-signature')
    if (modernSignature) {
      let timestamp: number | null = null
      const signatures: string[] = []
      for (const part of modernSignature.split(',')) {
        const [key, ...rest] = part.trim().split('=')
        const value = rest.join('=').trim()
        if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value)
        if (key === 'v1') {
          const separator = value.indexOf(':')
          if (separator > 0) signatures.push(value.slice(separator + 1))
        }
      }
      const now = Math.floor(Date.now() / 1000)
      if (timestamp === null || Math.abs(now - timestamp) > 300 || signatures.length === 0) return false
      const expected = createHmac('sha512', this.webhookSecret)
        .update(String(timestamp) + '.')
        .update(rawBody)
        .digest('hex')
      return signatures.some((signature) => safeEqualHex(signature, expected))
    }

    // Legacy X-Paystack-Signature uses the API secret over the exact raw body.
    const legacySignature = header('x-paystack-signature')
    if (!legacySignature) return false
    const expected = createHmac('sha512', this.secretKey).update(rawBody).digest('hex')
    return safeEqualHex(legacySignature, expected)
  }

  async normalizeWebhookEvent(rawBody: string): Promise<NormalizedBillingEvent | null> {
    const event = JSON.parse(rawBody) as {
      event?: string
      data?: {
        id?: number | string
        reference?: string
        status?: string
        amount?: number
        currency?: string
        customer?: { customer_code?: string }
        metadata?: Record<string, unknown> & { godan_reference?: string }
        subscription?: { subscription_code?: string }
      }
    }
    const data = event.data
    if (!data) return null
    const reference = data.metadata?.godan_reference || data.reference
    if (event.event === 'charge.success') {
      if (!data.reference || typeof data.amount !== 'number' || !data.currency) {
        throw new Error('Paystack charge.success is missing its reference, amount or currency.')
      }
      // Never fulfill from a webhook alone: verify the transaction directly
      // with Paystack and reject mismatched amounts/currencies before dispatch.
      const verified = await this.verifyTransaction(data.reference)
      if (
        verified.amount !== data.amount ||
        verified.currency.toUpperCase() !== data.currency.toUpperCase()
      ) {
        throw new Error('Paystack transaction verification did not match the webhook amount and currency.')
      }
      return {
        type: 'payment.succeeded',
        providerEventId: String(data.id ?? data.reference ?? ''),
        providerPaymentId: String(data.id ?? ''),
        reference,
        amount: typeof data.amount === 'number' ? data.amount / MINOR_UNIT : undefined,
        currency: data.currency?.toLowerCase(),
        providerCustomerId: data.customer?.customer_code,
        metadata: Object.fromEntries(Object.entries(data.metadata ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
        raw: event,
      }
    }
    if (event.event === 'charge.failed') {
      return {
        type: 'payment.failed',
        providerEventId: String(data.id ?? data.reference ?? ''),
        providerPaymentId: String(data.id ?? ''),
        reference,
        currency: data.currency?.toLowerCase(),
        raw: event,
      }
    }
    return null
  }

  async refund(params: RefundParams): Promise<void> {
    await this.request('/refund', {
      method: 'POST',
      body: JSON.stringify({
        transaction: params.providerPaymentId,
        ...(params.amount !== undefined ? { amount: Math.round(params.amount * MINOR_UNIT) } : {}),
        ...(params.reason ? { customer_note: params.reason } : {}),
      }),
    })
  }
}
