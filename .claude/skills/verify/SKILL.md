---
name: verify
description: Verify a change in ArchStudio by driving the running app and observing behaviour (not just running tests). Use when asked to verify a change, confirm a fix works, or validate a diff locally before pushing.
---

# Verify a change in ArchStudio

Local-first: this drives the real dev server via the Claude Preview tools. On web
(no Convex/Clerk runtime credentials) fall back to the static suite — `pnpm run check`,
`pnpm run typecheck`, `pnpm test` — and say so rather than pretending the app was driven.

## Setup

1. Start via `preview_start` with `.claude/launch.json`'s "All (dev:watch)" config
   (Convex backend + Vite together; port 3000).
2. For signed-in checks, create throwaway documents in the UI. Preview fixtures live under a separate owner and only their shared links are visible.
3. Use the regular sign-in form with a Clerk development account. Never put test credentials in client variables.

## Change → what to exercise

- `src/lib/timeline.ts` → `/roadmaps/$id`: drag/resize a bar, confirm adaptive-grid
  snap + persistence after reload.
- `src/lib/fields.ts` → add a custom field, set values, confirm validation.
- `convex/sharing.ts` → open `/share/$token` logged-out: read-only, and non-"link"
  visibility 404s.
- Diagrams → edit source, confirm debounced preview + version save.

## Always

Check console logs (`preview_console_logs`) for errors; re-check the change in dark mode
and at 375px width (`preview_resize`) — the two most common regressions per
`docs/records/reviews/`. Report observed behaviour, not just "tests pass."
