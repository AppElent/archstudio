---
type: runbook
description: Read when testing an isolated pull request preview or diagnosing cleanup.
version: 1.0.0
---

# Web previews

Apply `preview:web` to a trusted same-repository PR after reviewing the diff. Dependabot and forks are excluded. The [workflow](../../.github/workflows/preview.yml) builds `archstudio-pr` without routes and publishes `https://archstudio-pr-<number>.appelent.workers.dev`. Verify the URL on the commit under review. Pushes replace the preview.

Use the preview GitHub Environment and repository `PREVIEW_*` destinations from the [environment standard](../standards/environments.md). During migration the existing preview deploy key, test Clerk key and Cloudflare credentials remain step-only fallbacks. Remove these fallbacks after the first verified manifest-based deploy. The job rejects other Convex projects and non-test Clerk keys before building.

Removing the label discards this PR's disposable test data and Worker. Closing a PR also triggers [cleanup](../standards/previews/cleanup.md). The sweep only considers numbered PR preview deployments in `eric-jansen:roadmaps`. It rechecks closed PRs before deleting and verifies removal. Investigate a failed cleanup before requesting another preview. A missing key skips that provider. A cancelled build may finish after cleanup, so check the next close if the team quota remains full.
