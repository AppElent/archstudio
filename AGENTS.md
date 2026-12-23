# AGENTS.md

<!-- appelent-guidelines:start -->
Before implementing or reviewing code, read CODING_STANDARDS.md.
For UI work, also read DESIGN_SYSTEM.md. Follow their task-specific links.
<!-- appelent-guidelines:end -->

ArchStudio is a workspace for roadmaps and Mermaid diagrams. It runs TanStack Start on Cloudflare Workers with Clerk and Convex. Use pnpm.

| When you are… | Read |
| --- | --- |
| Setting up a checkout or running checks | [Development](docs/runbooks/development.md) |
| Editing features, access rules or storage | [Architecture](docs/contracts/architecture.md) |
| Changing login or account data | [Authentication](docs/standards/auth.md) and [account portal](docs/standards/account-portal.md) |
| Changing builds, previews or deployments | [Deployments](docs/standards/deployments.md) and [previews](docs/standards/previews.md) |
| Upgrading dependencies | Use the developer-home `upgrade-dependencies` skill. Keep tests intact. |
| Reviewing the app | Use the developer-home `review-app` skill. |

See the [documentation map](docs/README.md).

## Factory workflow

Follow the [developer-home runbook](https://github.com/AppElent/developer-home/blob/main/RUNBOOK.md) for ownership, review and delivery.
Use Linear team `APP`, label `app:archstudio` and branch `<type>/app-123-short-slug`.
Link the issue and explain risk in the PR. Match the `blast-radius:*` label and attach UI evidence for visible changes.
Keep production secrets out of the checkout. Production releases belong in GitHub Actions on reviewed main, never on a developer machine.
