---
type: runbook
description: Read when preparing a worktree or changing a deployment or sign-in configuration.
version: 2.0.0
---

# Environments

[Manifest](../../env.manifest.ts) owns the names and [shared routing](../standards/environments.md) owns the destinations.
The Convex project is `eric-jansen:roadmaps`. Its development backend is `quixotic-eel-62` and its production backend is `fortunate-okapi-118`. Keep these bindings stable when changing the repository name or hostname.

| Infisical folder | Tier | Keys | Source |
| --- | --- | --- | --- |
| `/` | dev, staging, prod | `clerk-publishable-key`, `clerk-jwt-issuer-domain` | Shared AppElent Clerk instance for that tier, native Convex integration with audience `convex` |
| `/` | dev, staging, prod | `cloudflare-account-id`, `cloudflare-account-token` | Cloudflare Workers account and scoped deploy token |
| `/archstudio` | dev | `convex-url`, `convex-deployment` | Convex development URL and selector `dev:quixotic-eel-62` |
| `/archstudio` | dev, staging, prod | `convex-deploy-key` | Convex project settings, respectively development, preview and production keys |
| `/archstudio` | dev, prod | `anthropic-api-key`, `anthropic-model` | Optional server-only Anthropic access and supported override. Keep previews free of model credentials. |

Only the owner enters values in Infisical. Run `pnpm env:generate` after a manifest change, then `pnpm env:check` without credentials.
Run `pnpm env:plan local` before `node scripts/workspace.mjs prepare`. Local files come from the dev tier. Shared development data is visible to other worktrees. Use an isolated backend for destructive checks.

Inspect `pnpm env:plan dev`, `pnpm env:plan preview --pr <number>` and `pnpm env:plan production` separately. The preview tier is staging in Infisical. Its GitHub destinations use repository-level `PREVIEW_` names. Dev and production target separate GitHub Environments limited to main. Changing a Worker secret may publish a version. Never apply a production plan as part of local verification.

## Preserve account access

Follow the [account continuity rehearsal](account-continuity.md). Before changing Clerk in production, compare the current issuer with the intended issuer. If they differ, keep the current issuer until an authorized migration can prove each old and new subject belongs to the same person. Never infer identity from an unverified email. Rehearse on isolated copies, inventory ownership and sharing, reject ambiguous mappings and verify every user's access before cutover. Retain the old issuer and subject mapping for rollback. Do not mix issuer changes and production data rewrites in the deployment workflow.
