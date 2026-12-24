---
type: runbook
description: Read when testing an isolated pull request preview or diagnosing cleanup.
version: 2.0.0
---

# Web previews

Apply `preview:web` to a trusted same-repository PR after reviewing the diff. Dependabot and forks are excluded. The [workflow](../../.github/workflows/preview.yml) builds `archstudio-pr` without routes and publishes `https://archstudio-pr-<number>.appelent.workers.dev`. Verify the URL on the commit under review. Pushes replace the preview.

Use the preview GitHub Environment and repository `PREVIEW_*` destinations from the [environment standard](../standards/environments.md). Deploy and cleanup use only the preview settings. If a setting is missing, check the staging source in Infisical and run `pnpm env:plan preview` before applying the configuration again. The job rejects other Convex projects and non-test Clerk keys before building.

Removing the label discards this PR's disposable test data and Worker. Closing a PR also triggers [cleanup](../standards/previews/cleanup.md). The sweep only considers numbered PR preview deployments in `eric-jansen:roadmaps`. It rechecks closed PRs before deleting and verifies removal. Investigate a failed cleanup before requesting another preview. A missing key skips that provider. A cancelled build may finish after cleanup, so check the next close if the team quota remains full.
