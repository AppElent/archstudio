---
type: runbook
description: Read when setting up a checkout, running the web app or checking changes.
version: 2.0.0
---

# Local development

Use Node 22.15 or newer and the pnpm version pinned in [package.json](../../package.json).

1. Run `pnpm install --frozen-lockfile`. No private package registry is required.
2. Use development settings for `VITE_CONVEX_URL` and `VITE_CLERK_PUBLISHABLE_KEY` from the same environment. The Convex issuer must match Clerk. Keep credentials server-side. Never copy environment files from another checkout.
3. Run `pnpm dev` and open the URL Vite prints (default port 3000). Use an isolated development backend for changes to Convex functions and throwaway data for write tests.
4. Run `pnpm verify` for Biome, strict project checks, TypeScript and Vitest, then `pnpm build` for the Worker bundle. Check the installed toolkit with `node scripts/sync-devtools.mjs --check`.

`pnpm build:development` checks that the bundle targets `archstudio-dev` and has no custom routes. It does not publish. If the check fails, inspect the Vite environment and generated Worker name before retrying.

For previews the Convex project needs a preview default for `CLERK_JWT_ISSUER_DOMAIN` matching the preview Clerk instance. Chat requires a server-only `ANTHROPIC_API_KEY`. Never bundle it with Vite or supply it to untrusted previews.
