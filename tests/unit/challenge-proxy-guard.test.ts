import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { classifyChallengePath, challengeLinkResolves, clearChallengeLookupCache, guardChallengePath } from '@/lib/challenges/proxy-guard'

const TENANT = '00000000-0000-0000-0000-000000000001'
const APP_ORIGIN = 'https://school.example.test'
function mockLookup(resolves: boolean) {
  const fn = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ resolves }) }))
  vi.stubGlobal('fetch', fn)
  return fn
}
const resolves = () => challengeLinkResolves('abcdef123456', TENANT, APP_ORIGIN)
beforeEach(() => clearChallengeLookupCache())
afterEach(() => vi.unstubAllGlobals())

describe('classifyChallengePath', () => {
  it.each([
    ['/reto/abcdef123456', { kind: 'token', token: 'abcdef123456' }],
    ['/es/reto/abcdef123456', { kind: 'token', token: 'abcdef123456' }],
    ['/en/reto/abc_DEF-123/', { kind: 'token', token: 'abc_DEF-123' }],
    ['/reto/abc', { kind: 'malformed' }],
    ['/reto/abc%20def123456', { kind: 'malformed' }],
    ['/es/reto/abcdef123456/extra', { kind: 'malformed' }],
    ['/es/courses/abcdef123456', null], ['/es/reto', null],
  ])('%s', (path, want) => expect(classifyChallengePath(path)).toEqual(want))
})
describe('challengeLinkResolves', () => {
  it('returns the server endpoint result and sends only token and tenant identifiers', async () => {
    const fn=mockLookup(true)
    expect(await resolves()).toBe(true)
    expect(fn).toHaveBeenCalledOnce()
    const requestedUrl=new URL(fn.mock.calls[0][0] as unknown as string)
    expect(requestedUrl.pathname).toBe('/api/internal/challenge-link-check')
    expect(requestedUrl.searchParams.get('token')).toBe('abcdef123456')
    expect(requestedUrl.searchParams.get('tenantId')).toBe(TENANT)
  })
  it('returns false when the server says the link does not resolve', async () => {
    mockLookup(false); expect(await resolves()).toBe(false)
  })
  it('caches the lookup', async () => {
    const fn=mockLookup(true); await resolves(); await resolves(); expect(fn).toHaveBeenCalledTimes(1)
  })
  it('fails open on errors and timeouts', async () => {
    const err=vi.spyOn(console,'error').mockImplementation(()=>{})
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:503,json:async()=>({})})))
    expect(await resolves()).toBe(true)
    vi.stubGlobal('fetch',vi.fn(async()=>{throw new DOMException('timed out','TimeoutError')}))
    clearChallengeLookupCache()
    expect(await resolves()).toBe(true)
    expect(err).toHaveBeenCalled()
    err.mockRestore()
  })
})
describe('guardChallengePath', () => {
  const run=(pathname:string)=>{
    const request=new NextRequest(`http://qa.lvh.me:3005${pathname}`)
    request.headers.set('x-tenant-id',TENANT)
    return guardChallengePath({request,pathname,tenantId:TENANT,locales:['en','es'],defaultLocale:'en',appOrigin:APP_ORIGIN})
  }
  it('passes non-challenge paths and live links through',async()=>{
    mockLookup(true); expect(await run('/es/courses')).toBeNull(); expect(await run('/es/reto/abcdef123456')).toBeNull()
  })
  it('rewrites dead links to a locale-aware 404 while preserving tenant context',async()=>{
    mockLookup(false); const res=await run('/es/reto/abcdef123456')
    expect(res?.status).toBe(404)
    expect(res?.headers.get('x-middleware-rewrite')).toBe('http://qa.lvh.me:3005/es/reto-not-found')
    expect(res?.headers.get('x-middleware-override-headers')).toContain('x-tenant-id')
    expect(res?.headers.get('x-middleware-request-x-tenant-id')).toBe(TENANT)
  })
  it('uses default locale without a prefix',async()=>{
    mockLookup(false); const res=await run('/reto/abcdef123456')
    expect(res?.headers.get('x-middleware-rewrite')).toBe('http://qa.lvh.me:3005/en/reto-not-found')
  })
  it('404s malformed tokens without a lookup',async()=>{
    const fn=mockLookup(false)
    for(const p of ['/es/reto/abc','/en/reto/abcdef123456/x']) expect((await run(p))?.status).toBe(404)
    expect(fn).not.toHaveBeenCalled()
  })
})
