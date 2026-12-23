---
version: 2.3.0
description: Design rules selected by platform and interaction.
---

# Design system

<!-- appelent-standards:start -->
## Shared guidance

For UI work, read [general design](docs/standards/general-design.md) and the affected platform:

| Platform | Read |
| --- | --- |
| Browser | [Web design](docs/standards/web-design.md) |
| Native | [Mobile design](docs/standards/mobile-design.md), plus [iOS](docs/standards/ios-design.md) or [Android](docs/standards/android-design.md) |

When the task matches a row, also read:

| Task | Read |
| --- | --- |
| Entering or adjusting a numeric value | [Number fields](docs/standards/number-fields.md) |
| Fullscreen, sheet, or keyboard-anchored editing, or drafts | [Editors](docs/standards/editors.md) |
| Quick creation in a composer pinned to the keyboard | [Keyboard composer](docs/standards/keyboard-composer.md) |
| Row actions, selection, or section menus in a list | [Actionable lists](docs/standards/lists.md) |
| Creating, reviewing, or building from a design study | [Design studies](docs/standards/design-studies.md) |

Project decisions below bind these standards to product components, identity, and justified exceptions.
Conform, improve, or differ as described in [working with standards](CODING_STANDARDS.md#working-with-standards).
<!-- appelent-standards:end -->

## Project decisions

Keep existing Radix UI primitives for their established focus behavior and keyboard interactions. This is a project exception to the Base UI baseline. Use Lucide icons.

Use the `--rm-*` tokens in [styles.css](src/styles.css) for panels, grid lines, bars and accent colors. Reuse `rm-btn-primary` for primary actions and `rm-panel` for surfaces. Keep light and dark colors paired. `THEME_INIT_SCRIPT` selects the initial theme before paint and `ThemeSync` follows changes.
