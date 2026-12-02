# goDan Platform Open-source

**An open-source, multi-tenant learning platform for schools, academies, and independent educators.** Each school can operate its own branded learning environment while sharing one application deployment. Learners can enroll in courses, study lessons, complete assessments, track progress, and earn certificates.

[![CI](https://github.com/godanke/godan-SaaS-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/godanke/godan-SaaS-platform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Contributions welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**Repository:** [github.com/godanke/godan-SaaS-platform](https://github.com/godanke/godan-SaaS-platform) · **Setup:** [Getting Started](docs/GETTING_STARTED.md) · **Contribute:** [CONTRIBUTING.md](CONTRIBUTING.md) · **Security:** [SECURITY.md](SECURITY.md)

## What it includes

| Area | Capabilities |
|---|---|
| **Multi-tenancy** | School subdomains, tenant branding, tenant-scoped roles, and PostgreSQL Row Level Security (RLS) for data isolation |
| **Learning** | Courses, lessons, exercises, checkpoints, exams, progress tracking, and spaced repetition |
| **Assessment** | AI-assisted grading, exam workflows, and learner progress tools |
| **Certificates** | Certificate generation and public verification |
| **Billing and payments** | School plans, feature gating, billing flows, and payment-provider integrations; availability depends on provider configuration |
| **AI tools** | AI tutor features and an optional MCP server in `mcp-server/` |
| **Engagement** | XP, levels, streaks, achievements, challenges, and leaderboards |
| **Creator tools** | Landing-page generation and a drag-and-drop page builder |
| **Internationalization** | English and Spanish interfaces |

## Technology

- Next.js 16, React 19, and TypeScript
- Supabase: PostgreSQL, Auth, Storage, and Row Level Security
- Tailwind CSS and shadcn/ui
- next-intl
- Vitest and Playwright
- Optional MCP server

## Requirements

- Node.js 24
- npm (use the npm version compatible with the committed lockfile)
- Docker Desktop or Docker Engine
- [Supabase CLI](https://supabase.com/docs/guides/cli)

## Run locally

### 1. Clone the repository and install dependencies

```bash
git clone https://github.com/godanke/godan-SaaS-platform.git
cd godan-SaaS-platform
npm ci
```

### 2. Start local Supabase

Docker must be running.

```bash
supabase start
supabase status
```

### 3. Configure your local environment

Copy the example file:

```bash
cp .env.example .env.local
```

Set the required local Supabase values in `.env.local`. Get the local URL and keys from `supabase status`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY=<local publishable key>
SUPABASE_SERVICE_ROLE_KEY=<local secret key>
NEXT_PUBLIC_PLATFORM_DOMAIN=lvh.me:3000
NEXT_PUBLIC_APP_URL=http://lvh.me:3000
```

The publishable key is intended for client-side use. The Supabase secret/service-role key bypasses RLS and must remain server-side. Never place it in a `NEXT_PUBLIC_*` variable, commit it, or share it in an issue or pull request.

### 4. Apply local migrations and seed data

```bash
npm run db:reset
```

This resets the **local Docker database**, applies migrations, and loads local development seed data. It is destructive to that local database. Never point this command at a production or shared hosted database.

### 5. Start the app

```bash
npm run dev
```

Open **http://lvh.me:3000** rather than `localhost:3000`. Tenant routing uses subdomains, and `lvh.me` resolves to your local machine.

The local seed includes demo accounts and passwords for development/testing only. They are not production credentials; never reuse them on a deployed instance. See [Getting Started](docs/GETTING_STARTED.md) for the full walkthrough and seeded tenant details.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run test:unit` | Run unit tests |
| `npm test` | Run Playwright end-to-end tests |
| `npm run db:reset` | Reset the local Supabase database, apply migrations, and seed local data |
| `npm run db:types` | Regenerate Supabase TypeScript database types |
| `npm run mcp:build` | Build the MCP server sub-project |

## Documentation

- [Getting Started](docs/GETTING_STARTED.md) — local setup, environment, database, tests, and troubleshooting
- [Project overview](docs/PROJECT_OVERVIEW.md) — product and architecture overview
- [Database schema](docs/DATABASE_SCHEMA.md) — database structure and relationships
- [Authentication](docs/AUTH.md) — authentication flows
- [Monetization](docs/MONETIZATION.md) — billing and payment architecture
- [MCP setup](docs/MCP_SETUP.md) — optional MCP server and AI tooling
- [Contributing](CONTRIBUTING.md) — development workflow and review expectations
- [Security policy](SECURITY.md) — how to report vulnerabilities

## Security

Security is especially important in a multi-tenant application.

- RLS is a core data-isolation boundary. New tables and policies must be reviewed and tested for cross-tenant access.
- Never expose Supabase service-role keys, payment credentials, encryption keys, webhook secrets, or other private values to the browser.
- Keep real credentials in your deployment platform's secret manager or GitHub Actions secrets—not in source files, commits, logs, screenshots, or public issues.
- Use separate credentials for local development, previews, and production.
- Report suspected vulnerabilities privately using the instructions in [SECURITY.md](SECURITY.md); do not publish exploit details in an issue.
- Maintainers should complete the [GitHub security settings checklist](docs/GITHUB_SECURITY_SETUP.md) before inviting outside contributors.

See [SECURITY.md](SECURITY.md) for the reporting process and scope.

## Contributing

Bug reports, documentation improvements, translations, tests, and code contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), follow the pull-request template, and review the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

This project is licensed under the [MIT License](LICENSE).
