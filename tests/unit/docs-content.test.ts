import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { docsLink } from '@/lib/docs/content'

describe('docsLink', () => {
  it('serves relative documentation media from the static CDN path', () => {
    expect(docsLink('../qa/flow.gif', 'en', 'verification/report'))
      .toBe('/_next/static/docs/qa/flow.gif')
  })

  it('keeps documentation routes and external links unchanged', () => {
    expect(docsLink('../AUTH.md#sessions', 'es', 'guides/setup'))
      .toBe('/es/docs/AUTH#sessions')
    expect(docsLink('https://example.com/guide.pdf', 'en', 'guides/setup'))
      .toBe('https://example.com/guide.pdf')
  })
})
