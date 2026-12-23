---
type: runbook
description: Read before enabling releases or diagnosing a rejected main deployment.
version: 1.0.0
---

# Releases from main

Both release gates start disabled. The repository variables below authorize future shipping merges, including changes to Convex. A green check alone says nothing about a live release.

1. Complete [environment setup](environments.md) and review [monitoring](sentry.md). Verify the existing project and all account ownership before switching the Clerk issuer. Confirm the main-only branch policy on both GitHub Environments. Have the owner provision credentials through Infisical and inspect the names-only plans before applying. Retire the temporary preview fallbacks separately.
2. With explicit release approval, set repository variable `DEV_RELEASE` to `archstudio-dev` after the dev environment is ready. Confirm the development key targets `quixotic-eel-62`, then verify the function summary, login and smoke request on the next shipping merge.
3. Wrangler in CI can replace an existing hostname or DNS record without prompting. Stop on any conflict. Verify that `archstudio.appelent.nl` is available in the correct Cloudflare zone, the shared Clerk instance allows that origin, the account migration has passed and the production key targets `fortunate-okapi-118`. Only after approval set `PRODUCTION_RELEASE` to `archstudio.appelent.nl`. The next shipping merge reruns CI, builds against Convex, deploys the backend and publishes the Worker. DNS and certificate issuance can outlast the smoke retries. Check the release state before retrying since both services may already be live. Confirm the smoke check and verify a returning user's data on the new hostname.
4. To stop further releases, remove the corresponding gate and inspect any running jobs. For rollback, revert through a reviewed main PR. Never rerun an older deployment or publish from a laptop. A backend change can outlive a failed Worker rollout, so keep old clients compatible.

To verify locally without publishing, run `pnpm build` then `node scripts/guard-worker.mjs production`. Repeat with `pnpm build:development` and `dev`, then `CLOUDFLARE_ENV=pr pnpm build` and `pr`. The latter two must have no routes. Use [the deployment checks](../standards/deployments/verify.md) for live verification.
