# Security Policy

## Supported versions

Security fixes are currently provided for the latest code on the default branch (`main`). If you operate a fork or an older deployment, review and apply relevant fixes yourself.

## Reporting a vulnerability

**Please do not report security vulnerabilities in public GitHub issues, pull requests, or discussions.**

Use GitHub's private vulnerability reporting for this repository:

[Report a vulnerability privately](https://github.com/godanke/godan-SaaS-platform/security/advisories/new)

If private reporting is unavailable, email **security@godan.co.ke** with `[security]` in the subject. Do not include live credentials, personal data, or production customer information in the initial report.

Please include:
- A concise description of the issue and its potential impact
- The affected component, route, or migration
- Reproduction steps or a proof of concept against your own local/test instance
- Any suggested mitigation, if known

We aim to acknowledge reports within five business days. Please allow a reasonable period for investigation and remediation before public disclosure. We will coordinate disclosure with the reporter where practical.

## In-scope areas

The following issues are particularly important:

- Cross-tenant access to another school's records, files, or users
- Privilege escalation between student, teacher, tenant administrator, and platform administrator roles
- Row Level Security (RLS) bypasses or unsafe database functions
- Authentication, session, OAuth, and account-recovery vulnerabilities
- Payment, entitlement, webhook, payout, or billing-integrity flaws
- Exposure of Supabase service-role keys, provider credentials, encryption keys, or other server-side secrets
- Unsafe file uploads, storage policies, or access-control failures
- Remote code execution, injection, or other exploitable application vulnerabilities

## Out of scope

- Local development seed accounts and their demo passwords. These are intended only for a local database created by the documented development setup and must never be used in production.
- Public Supabase publishable/anon keys and other values explicitly designed for browser use, provided they are correctly scoped and protected by RLS. A service-role/secret key is never public.
- Findings that require an operator to intentionally disclose their own secrets or deliberately disable documented security controls.
- Automated scanner output without a demonstrated security impact, or denial-of-service reports based solely on high-volume traffic.

## Self-hosting security checklist

Operators deploying their own instance are responsible for:

- Keeping `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, webhook secrets, cron secrets, and encryption keys in server-side secret storage only.
- Never using a service-role/secret key in a `NEXT_PUBLIC_*` variable.
- Applying reviewed database migrations and verifying RLS policies for every exposed table.
- Restricting production Supabase Auth redirect URLs to trusted domains.
- Configuring payment webhooks and verifying their signatures.
- Using unique secrets for production and rotating any credential that may have been exposed.
- Keeping dependencies and the hosting platform up to date.
- Taking and testing backups before database changes.

For development and contribution guidance, see [CONTRIBUTING.md](CONTRIBUTING.md).
