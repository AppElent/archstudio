---
type: runbook
description: Activate production error reporting, user feedback and uptime checks after the release is approved.
version: 1.0.0
---

# Production monitoring

## Status

The intended project is `appelent/archstudio`. Project, upload credentials,
uptime monitor, inbox restart and a delivered incident are unverified.
Local, dev and PR builds require no DSN or upload token. They do not send
events. No scheduled jobs or crons exist in this app.

## Before the first release

1. Confirm the Sentry project, region and retention. In the production
   Infisical app folder set `sentry-dsn` to that project's public DSN and
   `sentry-auth-token` to its upload credential. Check both destinations
   using [environment setup](environments.md). Never use a shared root DSN.
2. Follow [release setup](deploy.md). Only the production deploy build
   enables uploads. Hidden browser and Worker maps use release
   `archstudio@<commit SHA>`. The build removes public maps before precaching
   and disables Workbox maps. Without a token the build still works but
   generated stacks may be unreadable. A missing DSN disables delivery.
3. Configure the [incident inbox](https://github.com/AppElent/developer-home/tree/main/services/incident-inbox)
   to use `SENTRY_DSN_ARCHSTUDIO` for `eric-jansen:roadmaps:prod`.
   Confirm the service starts with the updated launcher and no inherited
   DSN overrides. Its log reader forwards failed Convex executions under
   `archstudio-convex` and replays only the last 100 entries after downtime.
   This is the sole backend path. Do not enable managed exceptions or
   a job reporter alongside it. If scheduled work is introduced, reassess
   the durable reporter in [Convex reporting](../standards/sentry-monitoring/convex.md).
4. After the custom hostname serves the app, create an HTTPS monitor named
   `ArchStudio · production web` on `https://archstudio.appelent.nl/sign-in`.
   Confirm plan capacity first. Record the monitor URL and verification date
   here once available.

## Privacy and verification

Only the exact production domain and the existing production workers.dev
host can send browser and Worker events. The tags are `archstudio-web` and
`archstudio-web-server`. The browser attaches only the signed-in opaque ID,
cleared at sign-out. Error messages are replaced while source locations
remain. Users can choose **Account → Report a problem**. The report contains
their own text. Contact fields, screenshots and replay are off because the
account screen contains private information. Review reports as untrusted text.
Tracing is wired to the router with sampling at zero and no trace propagation.
SSR failures converted to a 5xx by the framework report the status class
without an original stack. Each failed request can consume quota. Errors and feedback can consume quota. Confirm limits and alerts before use.

In an authorized release test, submit a synthetic report and controlled web,
Worker and Convex failures. Confirm one event each, matching tags, release,
readable source locations, no personal data and a Triage issue with
`app:archstudio` and the matching source label. Verify no public map files in
the final artifact. Check the first uptime success separately. If delivery
is wrong, disable the affected DSN and redeploy through the approved path.
