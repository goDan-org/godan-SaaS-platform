import { createHmac } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { PaystackPaymentProvider } from '@/lib/payments/paystack-provider'

describe('PaystackPaymentProvider', () => {
  const secret = 'sk_test_godan'
  const provider = new PaystackPaymentProvider(secret)

  it('declares hosted checkout and self-managed plan periods, not native subscriptions', () => {
    expect(provider.capabilities.supportsHostedCheckout).toBe(true)
    expect(provider.capabilities.supportsNativeSubscriptions).toBe(false)
    expect(provider.capabilities.selfManagedPeriod).toBe(true)
  })

  it('verifies the HMAC-SHA512 signature over the exact raw webhook body', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 123, reference: 'tx-1' } })
    const signature = createHmac('sha512', secret).update(body).digest('hex')
    await expect(provider.verifyWebhook(body, { 'x-paystack-signature': signature })).resolves.toBe(true)
    await expect(provider.verifyWebhook(body, { 'x-paystack-signature': 'bad-signature' })).resolves.toBe(false)
    await expect(provider.verifyWebhook(body + ' ', { 'x-paystack-signature': signature })).resolves.toBe(false)
  })

  it('verifies the timestamped Paystack-Signature signing-secret format', async () => {
    const webhookSecret = 'whsec_test_signing_secret'
    const modernProvider = new PaystackPaymentProvider(secret, webhookSecret)
    const body = JSON.stringify({ event: 'charge.success', data: { id: 456 } })
    const timestamp = Math.floor(Date.now() / 1000)
    const signature = createHmac('sha512', webhookSecret)
      .update(String(timestamp) + '.')
      .update(body)
      .digest('hex')
    await expect(modernProvider.verifyWebhook(body, {
      'Paystack-Signature': 't=' + timestamp + ',v1=whk_test:' + signature,
    })).resolves.toBe(true)
    await expect(modernProvider.verifyWebhook(body, {
      'Paystack-Signature': 't=' + (timestamp - 301) + ',v1=whk_test:' + signature,
    })).resolves.toBe(false)
  })

  it('normalizes successful charges to the shared event contract and major currency units', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: true,
      data: { status: 'success', amount: 12500, currency: 'KES', reference: 'ref-1' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
    const body = JSON.stringify({
      event: 'charge.success',
      data: {
        id: 123,
        reference: 'ref-1',
        status: 'success',
        amount: 12500,
        currency: 'KES',
        metadata: { godan_reference: 'ref-1', userId: 'user-1', tenantId: 'tenant-1' },
      },
    })
    const event = await provider.normalizeWebhookEvent(body)
    expect(event).toMatchObject({
      type: 'payment.succeeded',
      providerEventId: '123',
      providerPaymentId: '123',
      reference: 'ref-1',
      amount: 125,
      currency: 'kes',
      metadata: { godan_reference: 'ref-1', userId: 'user-1', tenantId: 'tenant-1' },
    })
    vi.unstubAllGlobals()
  })
})
