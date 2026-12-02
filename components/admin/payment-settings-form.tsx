'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { updateSettings } from '@/app/actions/admin/settings'
import type { SettingsGroup } from '@/app/actions/admin/settings'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { IconInfoCircle } from '@tabler/icons-react'
import { useLocale, useTranslations } from 'next-intl'
import { SCHOOL_CURRENCIES } from '@/lib/countries'
import PaymentProviderRow from '@/components/admin/payment-provider-row'

interface PaymentSettingsFormProps {
  settings: SettingsGroup
  connect?: {
    accountId: string | null
    chargesEnabled: boolean
    detailsSubmitted: boolean
    payoutsEnabled: boolean
  }
  solanaWalletAddress?: string
  binancePersonal?: { payId: string | null; hasCredentials: boolean }
  paystackConfigured?: boolean
  paypalConfigured?: boolean
}

export default function PaymentSettingsForm({
  settings,
  paystackConfigured = false,
  paypalConfigured = false,
}: PaymentSettingsFormProps) {
  const t = useTranslations('dashboard.admin.settings.form')
  const locale = useLocale()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [flags, setFlags] = useState({
    paystack: settings.paystack_enabled?.value?.enabled ?? true,
    paypal: settings.paypal_enabled?.value?.enabled ?? false,
  })
  const setFlag = (key: keyof typeof flags) => (enabled: boolean) =>
    setFlags((current) => ({ ...current, [key]: enabled }))

  const currency = String(settings.currency?.value?.value ?? 'KES')
  const currencyOptions = currencyChoices(currency, locale)
  const taxRate = Number(settings.tax_rate?.value?.value ?? 0)
  const invoicePrefix = String(settings.invoice_prefix?.value?.value ?? 'INV')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    const formData = new FormData(event.currentTarget)
    setIsSubmitting(true)
    try {
      const result = await updateSettings({
        paystack_enabled: { enabled: flags.paystack },
        paypal_enabled: { enabled: flags.paypal },
        currency: { value: formData.get('currency') as string },
        tax_rate: { value: parseFloat(formData.get('tax_rate') as string) },
        invoice_prefix: { value: formData.get('invoice_prefix') as string },
      })
      if (!result.success) throw new Error(result.error)
      toast.success(t('success'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('error'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{t('payment.howStudentsPay')}</h3>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t('payment.howStudentsPayDesc')}
          </p>
        </div>

        <div className="space-y-2">
          <PaymentProviderRow
            provider="paystack"
            name="Paystack"
            description="M-Pesa, cards and supported local payment methods through Paystack."
            enabled={flags.paystack}
            onEnabledChange={setFlag('paystack')}
            configured={paystackConfigured}
            setupHint="Add PAYSTACK_SECRET_KEY to the server environment before enabling payments."
          />
          <PaymentProviderRow
            provider="paypal"
            name="PayPal"
            description={t('payment.paypalHint')}
            enabled={flags.paypal}
            onEnabledChange={setFlag('paypal')}
            configured={paypalConfigured}
            setupHint="Configure PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server."
          />
        </div>

        <p className="flex max-w-2xl items-start gap-1.5 text-xs text-muted-foreground">
          <IconInfoCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          Paystack checkout currently uses one-time charges with GODAN-managed plan periods. PayPal remains available for automatic recurring subscriptions.
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-semibold">{t('payment.invoiceSettings')}</h3>
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="currency">{t('payment.currency')}</Label>
            <Select name="currency" defaultValue={currency}>
              <SelectTrigger id="currency"><SelectValue placeholder={t('payment.currencyPlaceholder')} /></SelectTrigger>
              <SelectContent>
                {currencyOptions.map(({ code, name }) => (
                  <SelectItem key={code} value={code}>{code} - {name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t('payment.currencyHint')}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tax_rate">{t('payment.taxRate')}</Label>
            <Input id="tax_rate" name="tax_rate" type="number" min="0" max="100" step="0.01" defaultValue={taxRate} placeholder="0" />
            <p className="text-xs text-muted-foreground">{t('payment.taxRateHint')}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="invoice_prefix">{t('payment.invoicePrefix')}</Label>
            <Input id="invoice_prefix" name="invoice_prefix" defaultValue={invoicePrefix} placeholder="INV" required />
            <p className="text-xs text-muted-foreground">{t('payment.invoicePrefixHint')}</p>
          </div>
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex justify-end border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? t('saving') : t('saveChanges')}
        </Button>
      </div>
    </form>
  )
}

function currencyChoices(saved: string, locale: string): { code: string; name: string }[] {
  const codes = new Set(SCHOOL_CURRENCIES)
  if (/^[A-Z]{3}$/.test(saved)) codes.add(saved)
  let names: Intl.DisplayNames | null = null
  try {
    names = new Intl.DisplayNames([locale], { type: 'currency' })
  } catch {
    names = null
  }
  return Array.from(codes)
    .sort()
    .map((code) => ({ code, name: names?.of(code) ?? code }))
}
