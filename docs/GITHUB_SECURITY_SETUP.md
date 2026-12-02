# GitHub Security Settings Checklist

This checklist is for maintainers of the public `godanke/godan-SaaS-platform` repository. The workflow files in this repository automate some checks, but GitHub repository-level protections must also be enabled in Settings.

## 1. Enable security features

Open [Settings → Code security and analysis](https://github.com/godanke/godan-SaaS-platform/settings/security_analysis).

Enable the available options:

- **Private vulnerability reporting** — lets researchers send reports without publishing an issue.
- **Dependency graph** — provides dependency inventory for Dependabot.
- **Dependabot alerts** — notifies maintainers about vulnerable dependencies.
- **Dependabot security updates** — opens pull requests for supported security fixes.
- **Secret scanning** — scans repository content and history for supported credential patterns.
- **Push protection** — blocks supported secrets before they are pushed.
- **Code scanning** — CodeQL workflow is included in `.github/workflows/codeql.yml`; confirm its results appear in the repository's Security tab after the workflow runs.

If an option is not shown, check the current GitHub plan and organization policy. Do not disable an available security feature just to make a workflow pass.

## 2. Restrict GitHub Actions permissions

Open [Settings → Actions → General](https://github.com/godanke/godan-SaaS-platform/settings/actions).

Recommended settings:

- Set the default `GITHUB_TOKEN` permission to **Read repository contents**.
- Keep write permissions limited to individual workflow jobs that explicitly need them.
- Require approval for workflows from outside collaborators or first-time contributors, where available.
- Do not allow secrets or write tokens to be sent to workflows running from fork pull requests.
- Allow only GitHub-provided actions and trusted/verified actions that the project actually uses.

The workflows in this repository declare their own permissions. Keep those permissions narrow when adding new workflows.

## 3. Protect the default branch

Open [Settings → Rules → Rulesets](https://github.com/godanke/godan-SaaS-platform/settings/rules) and create an active branch ruleset:

- **Name:** Protect main
- **Target:** Include the `main` branch
- **Require a pull request before merging**
- **Require conversation resolution before merging**
- **Block force pushes**
- **Block branch deletion**
- **Require successful status checks** after the checks below have run at least once on a pull request:
  - CI verification and tests
  - MCP server tests
  - CodeQL analysis
  - Dependency review
  - Relevant end-to-end test jobs

Choose the exact check names from GitHub's status-check picker after the workflows have completed. Do not guess check names or require a check that does not run on every pull request.

**Review approvals:** if you are currently the only maintainer, do not require one approval yet; GitHub does not allow an author to approve their own pull request, so that setting could prevent you from merging. Once a second trusted maintainer is available, require at least one approval and dismiss stale approvals when new commits are pushed.

Keep administrator bypass limited to trusted repository administrators for genuine emergency changes. Do not grant routine contributors bypass access.

## 4. Review access and secrets

Open [Settings → Collaborators and teams](https://github.com/godanke/godan-SaaS-platform/settings/access).

- Give outside contributors read or triage access unless they genuinely need write access.
- Grant maintain/admin permissions only to trusted maintainers.
- Review access periodically and remove former collaborators.
- Store deployment credentials in the hosting provider's secret manager or GitHub Actions secrets—not in repository files, issues, pull requests, or workflow logs.
- Keep production Supabase service-role keys, payment secrets, webhook secrets, cron secrets, and encryption keys server-side only.

## 5. Review existing history before announcing the project

After enabling secret scanning, review any alerts in the Security tab.

If a real credential is found:

1. Revoke or rotate it immediately with the service that issued it.
2. Replace it in every deployment environment and secret store that uses it.
3. Investigate whether it was used.
4. Remove it from Git history if necessary; deleting it from the latest file or commit does not invalidate a leaked credential.

Never test secret scanning by committing a real secret. Use GitHub's documented test strings or a safe test repository.

## 6. Keep the protections working

- Review Dependabot pull requests weekly.
- Review CodeQL and secret-scanning alerts promptly.
- Keep GitHub Actions dependencies updated.
- Require pull requests for changes to `main`.
- Revisit permissions whenever a new integration or deployment workflow is added.

This checklist complements the project's [Security Policy](../SECURITY.md). It does not replace application-level security review, RLS testing, or secure production configuration.
