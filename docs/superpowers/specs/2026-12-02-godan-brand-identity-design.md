# goDan Brand Identity Design

## Status

The expanded repo-wide scope was approved in conversation on 2026-12-02; this
written spec is pending review. It covers the goDan identity pass across
active, product-owned runtime, documentation, and repository metadata. Full
localization and Eastern Africa-focused SEO will have separate specs.

## Goal

Rebrand the existing LMS and its active project materials as **goDan** while
preserving routes, features, templates, tenant behavior, and user-authored
content. The production platform domain is `https://godan.co.ke`.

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
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, GitHub issue/workflow links,
  and the root npm package metadata still identify the upstream project or
  instance.
- The root `LICENSE` is MIT and credits Guillermo Marin. Other bundled license
  files include third-party notices and are not project branding.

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
6. **License transfer:** Keep the MIT license terms and replace the root
   `LICENSE` copyright notice with `Copyright (c) 2026 goDan`, based on the
   user's confirmation of authority over all code covered by the current
   notice. Leave all third-party notices intact.
7. **Preserve provenance:** Update active project materials, but leave dated
   archive reports and bundled third-party license/copyright notices intact.
8. **SEO boundary:** Update brand-dependent titles, descriptions, icons, and
   share metadata here. Keyword strategy, localized landing-page content,
   sitemap/robots work, and broader technical SEO belong to the separate
   Eastern Africa SEO workstream.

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
- Rebrand active project documentation, including the root README and
  contributor/security guidance. Correct clone, issue, discussion, advisory,
  workflow, live-site, and default-branch references to the current repository
  and domain.
- Update repository-owned package metadata that is internal to this app.
  Preserve externally consumed MCP package/tool identifiers to avoid breaking
  integrations.
- Publish the supplied contact details in the README and platform-owned public
  footer as direct links: `support@godan.co.ke`,
  `enquire@godan.co.ke`, and WhatsApp `+254718789974`.
- Update the private vulnerability-reporting contact to
  `support@godan.co.ke` and point the advisory URL at the current repository.
- Retain the MIT license terms and transfer the root copyright notice from
  Guillermo Marin to `goDan`, as confirmed by the user. Do not change
  third-party notices.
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
- Rewriting historical documents in `docs/archive/` or changing bundled
  third-party license and copyright notices.
- Inventing new product claims, taglines, or payment promises.

## Implementation Approach

1. Keep `APP_NAME` as the single source for the platform name and use the exact
   spelling `goDan`.
2. Replace the platform-owned mark and icon assets after receiving the approved
   logo files. Preserve existing layout and accessible text alternatives.
3. Search runtime code, translation catalogs, and active project documentation
   for stale platform identity and upstream repository references. Update
   product-owned references only; preserve archived history, tenant-authored
   content, and third-party material.
4. Update repository-owned README, contributing/security links, GitHub workflow
   examples, default-branch guidance, and root package metadata. Keep MCP
   API/package identifiers stable where external consumers may depend on them.
5. Add the provided support, enquiry, and WhatsApp contacts to the README and
   platform public footer; use localized labels in the existing English and
   Spanish catalogs.
6. Preserve the MIT terms and replace the root notice with
   `Copyright (c) 2026 goDan`, reflecting the user's confirmed authority for
   the full transfer. Do not edit license files belonging to bundled third
   parties.
7. Trace platform-generated canonical, Open Graph, Twitter, and absolute links
   through existing SEO and URL helpers. Configure the production base URL as
   `https://godan.co.ke` without hard-coding it into individual routes.
8. Verify tenant overrides still win and tenant pages retain their current
   hostname behavior.

No schema migration or new dependency is expected.

## Inputs and Deployment Requirements

- Required before asset implementation: approved primary logo and, if
  available, a square mark/icon and brand usage guidance. Do not fabricate a
  logo or infer a new global palette from incomplete assets.
- Contact details approved for public use: `support@godan.co.ke`,
  `enquire@godan.co.ke`, and WhatsApp `+254718789974`. Use
  `https://wa.me/254718789974` for the WhatsApp link.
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
  or English/Spanish catalogs; active product docs and GitHub links point to
  goDan/current repository values.
- README contact links and the platform footer use the supplied support,
  enquiry, and WhatsApp details.
- The MIT license terms remain intact and the root copyright notice names
  `goDan`; bundled third-party license and copyright notices are unchanged.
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
