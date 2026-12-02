import { createAdminClient } from '@/lib/supabase/admin'
import { isChallengesEnabled } from '@/lib/challenges/settings'

export const dynamic = 'force-dynamic'

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{6,128}$/
const TENANT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Minimal public challenge-link existence check used by the Edge proxy.
 * The elevated credential remains in the Node server runtime; only a boolean
 * leaves this endpoint. Challenge tokens are high-entropy bearer identifiers.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = url.searchParams.get('token') || ''
  const tenantId = url.searchParams.get('tenantId') || ''
  if (!TOKEN_SHAPE.test(token) || !TENANT_ID.test(tenantId)) {
    return Response.json({ resolves: false }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  const admin = createAdminClient()
  const [{ data: link, error: linkError }, { data: setting, error: settingError }] = await Promise.all([
    admin.from('challenge_links').select('tenant_id, active').eq('token', token).maybeSingle(),
    admin.from('tenant_settings').select('setting_value')
      .eq('tenant_id', tenantId).eq('setting_key', 'challenges_enabled').maybeSingle(),
  ])

  if (linkError || settingError) {
    console.error('Challenge link proxy lookup failed')
    return Response.json({ error: 'Lookup unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }

  const resolves = !!link && link.active === true && link.tenant_id === tenantId &&
    isChallengesEnabled(setting?.setting_value)
  return Response.json({ resolves }, { headers: { 'Cache-Control': 'no-store' } })
}
