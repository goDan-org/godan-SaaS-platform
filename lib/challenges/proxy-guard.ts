import { NextResponse, type NextRequest } from 'next/server'

/** Mirrors the token shape in `public-page.ts`. */
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{6,128}$/
const CHALLENGE_PATH = /^(?:\/(en|es))?\/reto\/([^/]+)(\/.*)?$/

export type ChallengePath = { kind: 'token'; token: string } | { kind: 'malformed' } | null

/**
 * `null` = not a challenge URL. `malformed` = a token that can never exist or an
 * extra path segment: 404 without touching the database.
 */
export function classifyChallengePath(pathname: string): ChallengePath {
  const m = CHALLENGE_PATH.exec(pathname)
  if (!m) return null
  const [, , token, rest] = m
  if (!TOKEN_SHAPE.test(token) || (rest && rest !== '/')) return { kind: 'malformed' }
  return { kind: 'token', token }
}

const LOOKUP_TIMEOUT_MS = 1500
const LOOKUP_TTL_MS = 5_000
const lookupCache = new Map<string, { ok: boolean; expiresAt: number }>()

/** Test seam. */
export function clearChallengeLookupCache() {
  lookupCache.clear()
}

/**
 * Whether `/reto/<token>` can possibly render on this host: the link exists,
 * is active, belongs to the host's school, and the school enabled challenges.
 * Only the proxy can answer with a real HTTP 404 here: `app/[locale]/loading.tsx`
 * wraps every page in Suspense, so a `notFound()` thrown by the page arrives
 * after the 200 status was streamed. The page still re-checks everything
 * (including the exercise state).
 *
 * Results are cached for a few seconds (a deactivated link keeps resolving for
 * at most that long at the proxy; the page and the attempt API check live).
 * Fails OPEN on a lookup error or timeout so the page decides; the error is
 * logged (never the key or the token).
 */
export async function challengeLinkResolves(
  token: string,
  tenantId: string,
  appOrigin: string,
): Promise<boolean> {
  const key = `${tenantId}:${token}`
  const cached = lookupCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.ok

  try {
    const url = new URL('/api/internal/challenge-link-check', appOrigin)
    url.searchParams.set('token', token)
    url.searchParams.set('tenantId', tenantId)
    const res = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS), cache: 'no-store' })
    if (!res.ok) throw new Error(`challenge lookup failed: HTTP ${res.status}`)
    const result = (await res.json()) as { resolves?: unknown }
    const ok = result.resolves === true
    if (lookupCache.size > 2000) lookupCache.clear()
    lookupCache.set(key, { ok, expiresAt: Date.now() + LOOKUP_TTL_MS })
    return ok
  } catch (err) {
    console.error('[challenges/proxy-guard] lookup failed, letting the page decide:', err instanceof Error ? err.message : 'unknown error')
    return true
  }
}

/** Route that only calls `notFound()`: it renders the branded `app/[locale]/not-found.tsx`. */
export const CHALLENGE_NOT_FOUND_ROUTE = 'reto-not-found'

/**
 * A real-404 rewrite for a dead challenge URL, or `null` to continue. The
 * rewrite carries `request` so the headers the proxy set (`x-tenant-id`)
 * reach the not-found page and it resolves the school's branding.
 */
export async function guardChallengePath(opts: {
  request: NextRequest
  pathname: string
  tenantId: string
  locales: readonly string[]
  defaultLocale: string
  appOrigin: string
}): Promise<NextResponse | null> {
  const parsed = classifyChallengePath(opts.pathname)
  if (!parsed) return null
  if (parsed.kind === 'token' && (await challengeLinkResolves(parsed.token, opts.tenantId, opts.appOrigin))) {
    return null
  }
  const first = opts.pathname.split('/')[1]
  const locale = opts.locales.includes(first) ? first : opts.defaultLocale
  return NextResponse.rewrite(new URL(`/${locale}/${CHALLENGE_NOT_FOUND_ROUTE}`, opts.request.url), {
    request: opts.request,
    status: 404,
  })
}
