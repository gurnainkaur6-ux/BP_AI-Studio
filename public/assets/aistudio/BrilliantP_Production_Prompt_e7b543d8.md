# Brilliant P AI Video Studio: Production Upgrade Prompt

Use after Phases 1-7 pass locally. This replaces the Phase 9 prompt. Paste into your coding agent.

```text
ROLE: Principal engineer, security architect and SRE. Turn the working local app into a multi-user production service. This overrides the local-only and "do not build SaaS" rules in the Master Build Prompt. All other rules still apply. Do one milestone at a time, show test output, and stop for my approval.

M0. PLAN ONLY
Audit the existing code. Give architecture diagram, data model, threat model, hosting options with current official pricing, cost per rendered minute, and migration risks. Build nothing until I approve a provider and a monthly budget cap.

M1. PLATFORM
PostgreSQL with tested migrations; S3-compatible storage with signed URLs; Docker images built in CI; separate dev, staging and production; secrets in a secret manager; HTTPS.

M2. ACCOUNTS
Proven auth library or provider (never custom crypto), email verification, password reset, secure cookies, CSRF protection, roles (owner, editor, viewer), workspaces. Enforce tenant isolation on every query and file, with tests that try cross-tenant access.

M3. RENDER SERVICE
Durable job queue, separate worker processes, idempotent jobs, retries with limits, timeouts, dead-letter handling, per-user quotas, autoscaling limits, sandboxed FFmpeg and document parsing.

M4. SAFETY AND ABUSE
Rate limits, upload scanning, AI spend caps and kill switch, content moderation, abuse reporting, no voice cloning without recorded consent.

M5. PRIVACY AND LEGAL
Data minimisation, account and data deletion, export, retention rules, privacy policy and terms drafts for legal review, India DPDP Act checklist, licence register for fonts, music, models and Remotion.

M6. OPERATIONS
CI/CD with rollback, error tracking, metrics, alerts, uptime checks, daily backups with a TESTED restore, runbooks.

M7. LAUNCH
Load test, security test against OWASP ASVS Level 2, accessibility check (WCAG 2.2 AA), staging sign-off, closed beta with 10-20 users before public release.

RELEASE GATES (all must be true, with evidence)
- Type check, lint, unit, integration and end-to-end tests pass in CI
- No open critical or high security findings
- Cross-tenant access tests pass
- Backup restored successfully
- Failed renders recover without duplicate charges or files
- Costs stay under the approved cap in load test
Report honestly anything not verified. Never claim "production ready" while a gate is open.
```
