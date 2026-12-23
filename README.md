# ArchStudio

The architect's workbench — roadmaps, diagrams, and more in one place.

ArchStudio is a real-time web app that hosts an architect's planning tools side by side.
Sign in and pick a tool from the Home launcher; everything is real-time, owner-private, and
shareable via read-only links.

## Tools

- **Roadmaps** — a real-time timeline planner. Lay out initiatives across lanes and
  timeframes, drag and resize bars on a zoomable timeline, add per-roadmap custom fields,
  sort them in a table, mark milestones, and share a read-only link. Import/export as JSON.
- **Diagrams** — a live Mermaid + PlantUML editor. Type on the left, see the rendered diagram
  on the right. Mermaid renders in the browser; PlantUML and other engines render via
  [kroki.io](https://kroki.io). Manual version history and read-only share links included.
- **AI helper** — when configured, the assistant edits the signed-in owner's
  open document and saves a checkpoint before each write. See [AI usage](docs/contracts/ai-usage.md)
  for daily limits and deployment order.

## Tech stack

- **Frontend:** React 19 + [TanStack React Start](https://tanstack.com/start) (SSR,
  file-based routing), deployed as a Cloudflare Worker.
- **Backend:** [Convex](https://convex.dev) — serverless, real-time queries and mutations.
- **Auth:** [Clerk](https://clerk.com) (JWT → Convex).
- **Styling:** Tailwind CSS v4 with a CSS-variable design system; light/dark theming.
- **Tooling:** [Biome](https://biomejs.dev) (lint/format), [Vitest](https://vitest.dev) (tests).

For the architecture, data model, and project conventions, see [architecture](docs/contracts/architecture.md).

## Development

Use the pinned pnpm version and run `pnpm install --frozen-lockfile`.
Follow [development](docs/runbooks/development.md) and [environment setup](docs/runbooks/environments.md)
before starting the web app with `pnpm dev`. Run `pnpm verify` and `pnpm build` before opening a PR.

## Cloudflare Workers

Run `pnpm build:development` to build and check the archstudio-dev Worker without deploying.
It requires a dev build with no custom routes. `pnpm deploy:dev` syncs the dev
Convex backend, builds and checks the Worker, then publishes it to workers.dev.
PR previews run through GitHub Actions. The package has no local production deploy command.
