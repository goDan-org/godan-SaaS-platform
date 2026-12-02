import { beforeEach, describe, expect, it, vi } from 'vitest'

const state: {
  role: string
  settingsRows: { setting_key: string; setting_value: { enabled?: boolean } | null }[]
} = { role: 'admin', settingsRows: [] }

function makeFakeAdmin() {
  return {
    from(table: string) {
      if (table !== 'tenant_settings') throw new Error(`Unexpected table: ${table}`)
      const builder = {
        select: () => builder,
        eq: () => builder,
        in: () => Promise.resolve({ data: state.settingsRows, error: null }),
      }
      return builder
    },
  }
}

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/supabase/tenant', () => ({ getCurrentTenantId: () => Promise.resolve('tenant-1') }))
vi.mock('@/lib/supabase/get-user-role', () => ({ getUserRole: () => Promise.resolve(state.role) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => makeFakeAdmin() }))

import { getEnabledPaymentProviders } from '@/app/actions/admin/settings'

const on = (key: string) => ({ setting_key: key, setting_value: { enabled: true } })
const off = (key: string) => ({ setting_key: key, setting_value: { enabled: false } })

beforeEach(() => {
  state.role = 'admin'
  state.settingsRows = []
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_paystack'
  process.env.PAYPAL_CLIENT_ID = 'paypal-client'
  process.env.PAYPAL_CLIENT_SECRET = 'paypal-secret'
  process.env.PAYPAL_WEBHOOK_ID = 'WH-TEST-1'
})

describe('getEnabledPaymentProviders — PayPal + Paystack only', () => {
  it('defaults to Paystack when the platform secret is configured', async () => {
    const result = await getEnabledPaymentProviders()
    expect(result).toEqual({ success: true, data: ['paystack'] })
  })

  it('includes PayPal only when the tenant enables it and credentials exist', async () => {
    state.settingsRows = [on('paypal_enabled')]
    const result = await getEnabledPaymentProviders()
    expect(result.success).toBe(true)
    expect(result.data.sort()).toEqual(['paypal', 'paystack'])
  })

  it('respects an explicit Paystack opt-out', async () => {
    state.settingsRows = [off('paystack_enabled'), on('paypal_enabled')]
    const result = await getEnabledPaymentProviders()
    expect(result.data).toEqual(['paypal'])
  })

  it('does not offer Paystack when the platform secret is missing', async () => {
    delete process.env.PAYSTACK_SECRET_KEY
    const result = await getEnabledPaymentProviders()
    expect(result.data).toEqual([])
  })

  it('does not offer PayPal when either credential is missing', async () => {
    state.settingsRows = [on('paypal_enabled')]
    delete process.env.PAYPAL_CLIENT_SECRET
    const result = await getEnabledPaymentProviders()
    expect(result.data).toEqual(['paystack'])
  })

  it('never exposes any legacy provider, even if old settings rows remain', async () => {
    state.settingsRows = [
      on('stripe_enabled'),
      on('lemonsqueezy_enabled'),
      on('solana_enabled'),
      on('binance_enabled'),
      on('binance_personal_enabled'),
      on('manual_enabled'),
    ]
    const result = await getEnabledPaymentProviders()
    expect(result.data).toEqual(['paystack'])
  })

  it('returns no providers for a non-admin', async () => {
    state.role = 'student'
    const result = await getEnabledPaymentProviders()
    expect(result).toMatchObject({ success: false, data: [], error: 'Unauthorized' })
  })
})
