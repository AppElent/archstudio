---
type: contract
description: Read when changing the app shell, editing, authentication or data ownership.
version: 1.2.0
status: current
---

# ArchStudio architecture

Two layers in one repo:
- **`src/`** — React 19 + TanStack React Start (SSR), file-based routing, deployed as a Cloudflare Worker.
- **`convex/`** — serverless backend: schema, queries, mutations. Real-time by default.

**The app shell.** `/` is a public, standalone landing route (outside `AppShell`). `/dashboard` is the authed Home launcher — a grid of `ToolCard`s. Each tool lives in its own section: Roadmaps at `/roadmaps/` (list) and `/roadmaps/$id` (editor); Diagrams at `/diagrams/` (list) and `/diagrams/$id` (editor). `Sidebar.tsx` / `BottomTabBar.tsx` nav = Home / Roadmaps / Diagrams. `AppShell` supplies navigation and a Clerk visibility check. Protected document routes mount their children inside `SessionGate` only after both Clerk and Convex authenticate. Account settings require Clerk alone. Changing users remounts the Convex provider and clears private editor state.

**Data flow:** `Clerk (auth) → JWT → Convex → useQuery subscriptions → React`. The Clerk provider wraps the Convex provider (`src/integrations/convex/provider.tsx` uses `ConvexProviderWithClerk`). `convex/auth.config.ts` reads `CLERK_JWT_ISSUER_DOMAIN` from the Convex backend's own env through the environment manifest. Shared Clerk includes the `convex` audience on the session token. Legacy installations can still use the `convex` JWT template.

**The single-subscription bundle.** The editor loads one query — `roadmaps.getBundle({ roadmapId })` — returning `{ roadmap, fields, lanes, items, milestones }` together (loader in `convex/lib/bundle.ts`). The whole editor subscribes to this one query, so any mutation pushes an atomic real-time snapshot. The public share path mirrors it: `sharing.getPublicRoadmap({ shareToken })` returns the same shape with **no auth** (like the diagram share query) and only for `visibility === "link"`.

**Auth/ownership is enforced server-side, always.** Every Convex function calls `requireUser(ctx)` (returns the Clerk subject = stored `userId`); every write re-verifies ownership via `requireRoadmapOwner(ctx, roadmapId)` (both in `convex/lib/auth.ts`). Child mutations (lanes/items/fields/milestones) look up the row, then check the parent roadmap's owner.

**Custom fields = embedded values map (Approach A).** Items are NOT one-column-per-field. Structural columns (`title`, `laneId`, `startDate`, `endDate`) are real schema fields; everything else lives in `items.values` — a `Record<string, string | number | string[] | null>` keyed by a field's `key`. Field definitions live in the `fields` table (`type`: text/number/date/select/multiselect; select types carry colored `options`). A roadmap is seeded with a `status` select field and one undeletable default lane on `create`. **`values` is validated app-side, not by the DB:** `src/lib/fields.ts#validateValues` builds a Zod schema from that roadmap's field definitions and runs before every item write.

**Pure logic is isolated in `src/lib/` and is the main test surface.** These framework-free modules are reused across the timeline, table, editor, and filters — change them, not the components, for behavior:
- `timeline.ts` — date↔pixel math: `buildPeriods`, `dateToX`/`xToDate`, `itemGeometry`, `snapDate`, `packLanes` (lane stacking), `resolveDrag` (drag/resize → snapped dates).
- `fields.ts` — `validateValues`, `displayValue`, `emptyValue`, ms↔date-input helpers (single source of truth for field handling).
- `itemQuery.ts` — `filterItems` / `sortItems` (drive both timeline and table).
- `roadmapIO.ts` — `serializeRoadmap` / `parseImport` (versioned JSON; items reference lanes by index).

**Timeline rendering.** `TimelineView` is the orchestrator: it computes `axisWidth = periods.length × columnWidth(zoom)` (per-zoom column width from `timeline.ts`), maps the window onto it, packs lanes, and renders. Item dates are day-precision; the zoom level only changes gridlines/labels, not stored data. Drag/resize is optimistic-local during the gesture and snaps to an adaptive grid (`snapGranularity(zoom)`: one tier finer than the visible columns) with a live snapped preview + guide line, committed once on pointer-up via `items.update`; `TimelineView` stays read-only when no `onItemDatesChange` is passed (that's how the share view reuses it). Bars render as a colored left line by default, or a solid fill when `roadmap.barColorMode === "fill"`.

**The Diagrams tool (mirrors Roadmaps' shape).** `diagrams` + `diagramVersions` Convex tables mirror `roadmaps`/`roadmapVersions`. Mermaid renders **client-side** (lazy `renderMermaid` module, `securityLevel: "strict"`); PlantUML and future engines render via **kroki.io** — `src/lib/kroki.ts` does deflate + base64url with the browser-native `CompressionStream` (no pako), and the SVG is shown as an `<img>` object URL, never inlined. The engine registry `src/lib/diagramEngines.ts` keys off `DiagramType = Doc<"diagrams">["type"]`, so adding a schema literal forces a matching registry entry. The split-view editor `/diagrams/$id` is CodeMirror 6 on the left and a debounced preview on the right (`useDiagramRender` retains the last good render across transient errors). Source autosaves after one second of inactivity. The editor sends the original source as `expectedSource` so the owner-checked mutation can reject a concurrent change. The field is optional for older clients. Unsaved text stays in memory during a lost Convex session. After a failure, the user can review and retry or discard the draft. Versions are manual or saved before a restore. Public share is `/share/diagram/$token` via `sharing.getPublicDiagram` (unauthenticated, mirroring `sharing.getPublicRoadmap`). `VersionManager` was generalized into a `VersionDialog` + thin per-entity wrappers.

**The editor route** `src/routes/roadmaps/$id.tsx` is the central orchestrator wiring the bundle to `TimelineView`/`ItemTable`, the slide-over `ItemEditorPanel`, and the manager dialogs (lanes/fields/milestones/settings/share/import-export). Each roadmap ID gets a separate `SessionGate` so a failed load cannot block the next roadmap.

**Test data** ([standard](../standards/test-data.md)). `convex/testData.ts` exposes `availability`, `load` and `clear`, gated by `testDataAllowed(ctx)` in `convex/lib/auth.ts` against `TEST_DATA_EMAILS`. The Account page shows the section only when `availability` is true. Markers per table:
- `roadmaps` and `diagrams` are test containers: `isTestData: true`, selected through `by_user_test` (`userId` plus `isTestData`).
- `fields`, `lanes`, `items`, `milestones`, `dependencies` and `roadmapVersions` go with their test roadmap; `diagramVersions` with their test diagram. What a user adds inside a test container is test data too.
- `aiUsage` is never test data.
`load` gives link-shared test rows fresh share tokens; only the internal `seed:seedDemo` fixture keeps its fixed `fixture-` tokens. Seeded names start with `[Test] `. Cleanup is bounded per transaction (`ClearBudget` in `convex/lib/seed/types.ts`, by stored document size). When test data outgrows one, `load` or `clear` returns `running` and the Settings section asks the user to press the same button again; a load seeds only in the call that finds nothing marked left. Each call is one confirmed click: nothing is scheduled and the client never continues on its own, so no stale step can undo a later action, outlive account deletion or act for another signed-in user.

## Conventions & gotchas

- **Authed `useQuery` must gate on `useConvexAuth()`.** On a cold load (deep link / hard refresh), `ConvexProviderWithClerk` calls `client.setAuth(...)` only *after* Clerk's session resolves, but a `useQuery` at the top of the component fires immediately — so the first query goes out unauthenticated and `requireUser` throws "Not authenticated". `<Show when="signed-in">` in `AppShell` doesn't help (the query runs above that gate). Gate every authed query with the `"skip"` sentinel until auth settles: `const { isAuthenticated } = useConvexAuth(); useQuery(api.x.y, isAuthenticated ? args : "skip")`. The `undefined` return covers the gap via the existing "Loading…" branch. The public share route is exempt (intentionally unauthenticated).
- **Biome** (not ESLint/Prettier): **tab** indentation, **double** quotes. Run `pnpm run check` before every commit. `src/routeTree.gen.ts` and `src/styles.css` are lint-excluded — never add lint-disable comments there.
- **Path aliases:** `@/*` and `#/*` → `src/`; `@convex/*` → `convex/`. Import generated types as `@convex/_generated/api` and `@convex/_generated/dataModel`.
- **`convex/_generated/` and `src/routeTree.gen.ts` are auto-generated** — never edit by hand. They regenerate via `pnpm exec convex dev` and `pnpm exec tsr generate` (or `pnpm dev`). Commit the regenerated output with the change that caused it.
- **Convex backend tests** use `convex-test` and live in `convex/*.test.ts` with `const modules = import.meta.glob("./**/*.ts")`. `convex/tsconfig.json` **excludes `**/*.test.ts`** (so TDD tests referencing not-yet-built functions don't fail the deploy typecheck) and sets `"types": ["node"]` (for `process.env` in `auth.config.ts`).
- **Component tests** opt into the DOM with a top-of-file `// @vitest-environment jsdom` docblock; `vitest.config.ts` defaults to the `node` environment. `test.exclude` also excludes `.claude/worktrees/**` and stray `node_modules_OLD`/`node_modules.*` dirs so parallel Claude Code worktrees don't register as phantom test suites.
- **Line endings:** `.gitattributes` pins `* text=auto eol=lf`. Biome enforces LF; without this, Windows autocrlf breaks `pnpm run check` after branch switches.
- **Forms:** TanStack Form + Zod. **UI primitives:** `radix-ui` (unified package — `import { Dialog } from "radix-ui"`). **Icons:** Lucide only. **Dates:** date-fns. Merge classes with `cn()` from `src/lib/utils.ts`.
- **Theming:** light/dark via CSS variables in `src/styles.css`; `__root.tsx`'s `THEME_INIT_SCRIPT` sets `.light`/`.dark` on `<html>` before paint. Roadmap-specific tokens are `--rm-*`; shared classes `rm-btn-primary` / `rm-panel` / `rm-label`.
- **Convex schema**: use the `v` validator builder; `_id`/`_creationTime` are automatic system fields (don't declare or index them). Add new shadcn components via `pnpm dlx shadcn@latest add <name>`.
- Account UI lives in `src/integrations/clerk`. Sign-in and sign-up use Clerk with hash routing and the configured instance’s enabled methods.

## Mermaid compatibility

Both the shared view and the editor load the same renderer. Mermaid 13 uses the
built-in strict, neutral SVG renderer for flowcharts, sequence, class, state,
Gantt and ER diagrams. The demo catalog needs no extension plugins. Keep
the last valid SVG while the user corrects a line or column error. The source
and version history remain unchanged when the layout changes.

The CodeMirror grammar highlights a subset of Mermaid. Flowcharts, sequence
diagrams and Gantt have dedicated parsers. Class, state and ER source remains
editable even where the highlighter lacks grammar support. Only the renderer
decides whether a diagram is valid.

The base renderer can display math, icon or HTML markup as literal text and
substitute its own layout for ELK or hand-drawn styling. The editor and shared
view flag those omissions when Mermaid reports them. This choice is based on
the sample catalog. No private production documents were inspected.
