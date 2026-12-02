import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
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

  it('normalizes successful charges to the shared event contract and major currency units', async () => {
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
  })
})
