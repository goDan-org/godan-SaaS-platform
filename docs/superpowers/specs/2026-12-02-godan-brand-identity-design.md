# goDan Brand Identity Design

## Status

Design sections were approved on 2026-12-02. The requested Eastern Africa scope
revision is incorporated and awaits confirmation. This spec covers only the
first workstream: platform identity and production-domain references. Full
localization and Eastern Africa-focused SEO will have separate specs.

## Goal

Rebrand the existing LMS as **goDan** while preserving its routes, features,
templates, tenant behavior, and user-authored content. The production platform
domain is `https://godan.co.ke`.

The exact brand spelling is `goDan` (lowercase `g`, uppercase `D`). The
user will supply the approved logo before asset implementation.

## Current Context

- `APP_NAME` is already centralized in `lib/app-name.ts` and can be overridden
  with `NEXT_PUBLIC_APP_NAME`.
- The public platform mark is served from `public/brand/logo-mark.svg`;
  platform favicon/icon assets are in `public/`.
- `lib/seo.ts` builds public metadata using the request host and falls back to
  `NEXT_PUBLIC_APP_URL`; tenant names take precedence over the platform name.
- Tenant branding is independently resolved from tenant data and
  `tenant_settings` (`site_name`, `logo_url`, and `favicon_url`).
- Some runtime messages and generated materials still contain hard-coded
  fallback product names and need a targeted audit.

## Design Decisions

1. **One platform identity:** Use the existing `APP_NAME` source for the
   platform name; do not introduce a competing name configuration.
2. **Preserve tenant identity:** A school's configured name, logo, favicon, and
   theme continue to override platform defaults on its own pages and materials.
   Do not bulk-edit tenant settings or tenant-authored content.
3. **Preserve product behavior:** Do not remove or restructure routes, features,
   page-builder templates, email templates, certificates, or other product
   capabilities. Update platform-owned identity within them only.
4. **No global palette change:** Keep the existing theme-token system intact.
   Tenant colors and accessible derived colors must continue to work.
5. **No host/routing redesign:** Keep current locale routes and tenant
   subdomain resolution. Use `godan.co.ke` as the configured production base
   URL for platform-owned absolute links; do not add a new `www` redirect or
   change tenant-host behavior in this workstream.
6. **SEO boundary:** Update brand-dependent titles, descriptions, icons, and
   share metadata here. Keyword strategy, localized landing-page content,
   sitemap/robots work, and broader technical SEO belong to the separate
   Kenya SEO workstream.

## Scope

### In scope

- Set the platform fallback name to `goDan` and update its production build
  configuration.
- Replace platform-owned logo/icon assets with the user-provided brand assets,
  including suitable favicon and app-icon variants where supplied assets allow.
- Audit user-visible runtime fallbacks and static platform-name strings in
  navigation, public pages, metadata, email and notification content, wallet
  labels, invoices, certificates, and other generated materials. Use the
  central platform name where a runtime value is appropriate.
- Ensure platform metadata and generated absolute URLs use the configured
  production base URL. On the main platform host, production canonical/share
  URLs should resolve to `https://godan.co.ke`; tenant pages must continue to
  use their tenant host and branding.
- Preserve English and Spanish behavior and message-catalog parity.

### Out of scope

- Adding or translating locales. The approved future locale set is English,
  Spanish, Swahili, Arabic, French, and Simplified Chinese; full UI
  localization and Arabic RTL support require a separate spec.
- Eastern Africa keyword/content strategy, sitemap and robots implementation,
  or guarantees about search ranking. Those belong to the separate SEO spec.
- DNS, certificate, hosting, or tenant-subdomain changes. These are deployment
  operations; this change only updates repository configuration and documents
  the required production base URL.
- Changes to tenant names, logos, themes, school-authored content, or template
  structure.
- Inventing new product claims, taglines, or payment promises.

## Implementation Approach

1. Keep `APP_NAME` as the single source for the platform name and use the exact
   spelling `goDan`.
2. Replace the platform-owned mark and icon assets after receiving the approved
   logo files. Preserve existing layout and accessible text alternatives.
3. Search runtime code and translation catalogs for stale platform-name
   fallbacks. Update only platform-owned references; leave historical
   documentation and tenant-authored content unchanged unless separately
   requested.
4. Trace platform-generated canonical, Open Graph, Twitter, and absolute links
   through the existing SEO and URL helpers. Configure the production base URL
   as `https://godan.co.ke` without hard-coding it into individual routes.
5. Verify tenant overrides still win and that tenant pages retain their current
   hostname behavior.

No schema migration or new dependency is expected.

## Inputs and Deployment Requirements

- Required before asset implementation: approved primary logo and, if
  available, a square mark/icon and brand usage guidance. Do not fabricate a
  logo or infer a new global palette from incomplete assets.
- Production deployment must expose the correct public app URL and build-time
  app-name value to the existing build/deployment pipeline. DNS and TLS must
  already route `godan.co.ke` to the application; this spec does not alter that
  infrastructure.

## Verification

- Focused tests confirm the platform fallback name is `goDan` and generated
  platform metadata/links use the configured base URL.
- Tenant metadata and tenant logo/favicon overrides continue to take
  precedence over platform defaults.
- No stale platform placeholder name remains in the targeted runtime surfaces
  or English/Spanish catalogs.
- Existing tenant-host and locale routing behavior is unchanged.
- Review logo, favicon, and icon rendering at supported sizes and in light and
  dark themes.
- Run `npm run typecheck`, `npm run build`, and the focused unit tests covering
  branding/SEO/message behavior.

## Follow-on Workstreams

1. **Full localization:** Extend the app from `en`/`es` to `sw`, `ar`, `fr`,
   and `zh-CN`; preserve existing locale URLs, translate platform-owned UI and
   built-in materials, implement Arabic RTL, and add catalog parity and
   directionality checks. Tenant-authored course and page content remains
   untouched.
2. **Eastern Africa-focused SEO:** Target the geographic Eastern Africa region
   using the UN M49 regional classification (rather than limiting scope to EAC
   members). Prioritize independent course creators and education providers,
   present verified goDan capabilities evenly, and implement localized
   metadata/content, canonical and hreflang coverage, structured data,
   sitemap/robots behavior, and indexing safeguards for private routes.
   Ranking outcomes cannot be guaranteed.
