# Netlify Deployment Compatibility Design

## Goal

Deploy the complete goDan LMS website on Netlify without disabling or removing
existing product features. Resolve the deploy failure where Netlify's generated
Next.js server handler exceeds the platform's 250 MB function limit.

## User intent and constraints

- Netlify is the required hosting platform.
- Preserve all existing website and server-side features.
- Prefer targeted packaging and import-boundary changes over broad dependency
  removal or feature degradation.
- Do not deploy to production or change Netlify account settings as part of
  implementation without explicit authorization.

## Current evidence

- The supplied deploy page identifies the generated `___netlify-server-handler`
  as larger than Netlify's 250 MB function limit.
- The latest provided log is for `main@767599c`, using Netlify Build 37.9.0,
  Next.js Runtime 5.16.10, and Node 24. It reports `packagePath: packages/core`
  while running the build from `/opt/build/repo` and loading the repository
  root `netlify.toml`.
- The Next.js build and static generation completed successfully (610 pages).
  Deployment then failed while uploading exactly one function,
  `___netlify-server-handler`; the log does not report its measured final size,
  only that it exceeds 250 MB.
- The project uses Next.js 16 App Router and Netlify's auto-detected Next.js
  Runtime.
- [`netlify.toml`](../../../netlify.toml) sets `GODAN_NETLIFY_BUILD=true`, runs
  `next build`, and then prints Next.js output-trace diagnostics.
- [`next.config.ts`](../../../next.config.ts) disables Docker standalone output
  and broad documentation tracing for Netlify builds.
- [`.github/workflows/netlify-build.yml`](../../../.github/workflows/netlify-build.yml)
  runs `netlify-cli build`, but does not yet enforce a measured size limit on
  the final adapter-generated function artifact.
- [`scripts/report-netlify-trace-size.mjs`](../../../scripts/report-netlify-trace-size.mjs)
  reports `.next` trace sizes per route. Those traces are useful for diagnosis
  but are not the final Netlify function package and cannot by themselves
  explain the handler's final size.
- The deploy's trace report records 548 trace files and 9,670 unique traced
  files totaling 521.6 MiB. It walks the entire `.next` directory and includes
  both `.next/server` and `.next/standalone` traces; identical routes appear
  under both trees, so this total is not a valid estimate of the single
  Netlify function size.
- The largest reported route traces are the documentation pages at 137.0 MiB,
  certificate issuance at 54.9 MiB, `next-server.js` at 34.4 MiB, the Open
  Graph route at 25.3 MiB, and a lesson page at 24.8 MiB. The top traced
  packages include `canvas` (46.2 MiB), `@img/sharp-libvips-linux-x64`
  (35.7 MiB), `next` (21.8 MiB), Shiki language grammars (15.2 MiB), and
  `pdfkit` (7.5 MiB).
- These are overlapping trace-level contributions, not evidence that each
  listed package is in the final Netlify function. In particular, the presence
  of `.next/standalone` traces during a build configured to select Netlify
  output needs investigation (whether output selection was ignored, or the
  trace directory was otherwise generated).
- The original deploy did not expose the handler contents or measured size.
  The local adapter measurement and mitigation are recorded below. No
  dependency or route should be removed based on the `.next` trace report alone.

### Local adapter reproduction and implementation

- An offline `netlify build` on Node 24.22.3 (Netlify Build 37.10.1,
  Next.js Runtime 5.16.10) generated the same
  `___netlify-server-handler`. The ZIP was 175,706,769 bytes and its
  uncompressed contents were 286,508,215 bytes; `docs/` accounted for 137.4
  MB. The supplied deploy used Netlify Build 37.9.0 and the same runtime.
- Netlify builds now exclude documentation media from server traces and copy
  the assets to `.next/static/docs`; relative doc links map to those CDN paths.
  The rebuilt function is 151,830,651 uncompressed bytes, and 230 media files
  totaling 134.7 MB are published as static assets.
- The size gate checks both the handler ZIP and expanded contents against the
  250,000,000-byte limit, and rejects environment files in the package. A
  production build had included `.env.local` in the function. A Netlify
  `onPostBuild` plugin now removes any `.env*` archive entries after framework
  packaging and before deployment; the tracing config also excludes them.
  Focused tests cover the archive-size and environment-file checks.
- The local docs page and a linked image both served successfully. A hosted
  deploy preview remains unverified; no production deploy was run.

## Platform constraints

Netlify's current Next.js documentation lists support for App Router, SSR, ISR,
static generation, Server Components, Server Actions, streaming, Route
Handlers, and image optimization. The solution should retain the Next.js
adapter and these behaviors; static export is not an acceptable workaround.

Next.js `serverExternalPackages` controls bundling of selected dependencies,
but externalizing a package does not necessarily remove it from the deployed
function. Use this setting only when measurements of the final adapter output
show that it reduces the packaged artifact without breaking runtime loading.

## Considered approaches

1. **Measure and optimize the existing Netlify adapter output (recommended).**
   Attribute the generated handler's contents to routes and packages, then
   make the smallest targeted changes to server import boundaries, lazy-load
   heavy dependencies where appropriate, and adapter-supported bundling
   settings. Preserve behavior and verify against the final function limit.
2. **Move heavy functionality into separate Netlify Functions or services.**
   This may reduce the shared handler, but introduces new runtime boundaries,
   deployment/configuration work, and possibly service operations. Keep as a
   later option only if the existing adapter cannot fit the function while
   retaining all features.
3. **Change hosting platform.**
   This avoids Netlify's function packaging constraint but violates the user's
   stated host preference; not selected.

## Proposed design

### 1. Diagnose the actual generated handler

- Reproduce the Netlify build with the same Netlify CLI/adapter path as CI.
- Identify the actual adapter-generated function artifact and how Netlify
  measures its size.
- Report its size and largest contributing files/packages without printing
  environment values or secrets.
- Determine why `.next/standalone` traces exist in the Netlify build despite
  the target-specific output configuration, and ensure diagnostics do not
  double-count duplicate trace trees.
- Correlate that list with existing per-route `.next` trace reports to identify
  which imports cause the shared handler to include each large dependency.
- If CI cannot reproduce the deploy's failure, request the complete Netlify
  build log and compare Node, adapter, environment, and dependency versions
  before changing application behavior.

### 2. Apply evidence-based packaging changes

- Keep all routes and functionality enabled.
- Change only the server/client import boundaries or lazy-loading strategy
  demonstrated to reduce the generated function.
- Consider Next.js external-package configuration only when final artifact
  measurements show a real reduction and a runtime smoke test confirms the
  external dependency resolves on Netlify.
- Do not remove payment providers, AI features, Sentry, or other dependencies
  solely based on their package size.
- If the shared handler still exceeds the limit, stop and present measured
  alternatives (including a separate-function/service design) for approval
  rather than silently degrading the site.

### 3. Make the packaging limit a CI gate

- Extend the existing Netlify compatibility workflow to inspect the actual
  adapter output after `netlify build`.
- Fail with the measured artifact size and a concise list of largest
  contributors when the platform limit is exceeded.
- Use the exact size metric that Netlify enforces, not the deduplicated
  `.next` trace total or an assumed compressed/uncompressed size.
- Keep diagnostics bounded and avoid listing environment values or secrets.

### 4. Validate before production

- Run the repository's typecheck and focused tests for any changed import
  boundaries.
- Run the Netlify adapter build and verify that the final handler is below the
  enforced size limit.
- Exercise representative public pages, authenticated dashboards, API/Route
  Handlers, and any affected heavy server-side feature in a deploy preview.
- Confirm production deploy remains a user-controlled step; implementation
  should not trigger a production deployment by itself.

## Failure handling and risks

- Netlify's adapter may produce different function layouts across versions.
  Discover the generated artifact from the installed/locked adapter rather than
  hard-coding an assumed path.
- Externalizing can shift dependency loading to runtime instead of reducing
  the uploaded package. Require artifact and runtime verification.
- Lazy imports may affect cold-start time or error timing. Exercise the
  affected route and feature after each change.
- A hard function limit may remain impossible to meet with the current shared
  handler while preserving all features. If so, report the measured gap and
  request approval before moving functionality to another runtime boundary.

## Success criteria

1. Netlify's adapter build completes and the generated server handler is below
   Netlify's enforced function limit.
2. The CI compatibility job verifies the final package size and fails
   clearly if future changes exceed the limit.
3. Representative public, authenticated, and API routes work in a deploy
   preview, including any feature whose dependency boundary changed.
4. No product feature is removed or silently disabled.
