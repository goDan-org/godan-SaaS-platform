import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const TENANT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Server-runtime bridge for the Edge proxy. The route verifies the Supabase
 * session, checks active membership in the host-resolved tenant, then updates
 * app_metadata using the server-only admin client.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null) as { tenantId?: unknown } | null
  const tenantId = body?.tenantId
  if (typeof tenantId !== 'string' || !TENANT_ID.test(tenantId)) {
    return Response.json({ error: 'Invalid tenant' }, { status: 400 })
  }

  const requestHeaders = await headers()
  const hostTenantId = requestHeaders.get('x-tenant-id')
  if (!hostTenantId || hostTenantId !== tenantId) {
    return Response.json({ error: 'Tenant does not match this host' }, { status: 403 })
  }

  const admin = createAdminClient()
  const { data: membership, error: membershipError } = await admin
    .from('tenant_users')
    .select('id')
    .eq('user_id', user.id)
    .eq('tenant_id', tenantId)
    .eq('status', 'active')
    .maybeSingle()

  if (membershipError || !membership) {
    return Response.json({ error: 'Active membership required' }, { status: 403 })
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { tenant_id: tenantId },
  })
  if (updateError) {
    console.error('Proxy tenant context update failed:', updateError.message)
    return Response.json({ error: 'Could not update tenant context' }, { status: 500 })
  }

  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
