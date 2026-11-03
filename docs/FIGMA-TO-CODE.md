# Figma → Code (Tally / barkada-split)

Repo-only rules for converting Figma (Tailwind v4 design system) into this Next.js + Tailwind v4 + shadcn app. Agents: also load `.cursor/skills/tally-figma-to-code` and the official Figma `figma-design-to-code` skill before `get_design_context`.

## Hard conversion law

**Always match Figma only.** Implement the selected frame’s visible structure, components, copy, and hierarchy. Do not retain, re-skin, or graft existing app chrome/features that the frame does not show (unless the user explicitly overrides for that task). Wire interactions to existing product actions when a control exists; omit controls the frame omits. The finished screen must match the Figma screenshot with no leftover out-of-frame home/chrome features.

**Never hardcode design values in JSX or CSS for Figma ports.**

Map every Figma padding, margin, gap, spacing, text size, border radius, color, and related token to a **named Tailwind utility** that exists in this codebase (or that you add via `@theme` first).

### Forbidden in new conversion output

- Arbitrary Tailwind: `p-[24px]`, `text-[14px]`, `rounded-[12px]`, `gap-[18px]`, `tracking-[0.12em]` (unless the value is already a named theme token)
- Raw hex / rgb / oklch in `className` or inline style for colors that belong in the design system
- Magic numbers such as `style={{ padding: 24 }}`

### Required steps

1. Read the Figma value (padding, margin, gap, radius, font size, color, etc.).
2. Map it to the closest **existing** Tailwind v4 utility this repo uses (`p-6` for 24px, `gap-4` for 16px, `rounded-xl`, `text-sm`, `bg-background`, `text-muted-foreground`, …).
3. Prefer semantic color tokens from [`app/globals.css`](../app/globals.css) (`bg-primary`, `text-foreground`, `bg-l0`, …) over palette hex.
4. If **no** matching utility exists for a design-system value → **extend** `@theme` / `:root` (and `.dark` if needed) in `app/globals.css`, then use the new named class. Do not ship arbitrary values as a workaround.

### Example

| Figma | Wrong | Right |
|-------|-------|-------|
| Padding 24px | `p-[24px]` or `style={{ padding: 24 }}` | `p-6` |
| Gap 16px | `gap-[16px]` | `gap-4` |
| Text 14px | `text-[14px]` | `text-sm` |
| Radius 10px (theme `--radius`) | `rounded-[10px]` | `rounded-lg` (maps to `--radius`) |
| Fill = background token | `bg-[#fff]` | `bg-background` |

### Component parity

Any **component** (or instance) in Figma must become a **real reusable code component** — not one-off markup pasted into the screen.

Applies to Button, Badge, Input, Tabs, Seat tile, Expense row, and any other Figma component.

1. Prefer an existing match under `components/ui/*` or `components/barkada/*` (Code Connect, name, or props).
2. If none exists, **create** a reusable component (`components/ui` for primitives, `components/barkada` for product UI), then use it on the screen.
3. Do **not** inline duplicate markup for the same Figma component across instances or screens.
4. Map Figma variants (`Size`, `Variant`, `State`) to props / `cva` variants the same way existing `button.tsx` does — still with named Tailwind tokens only.

| Figma | Wrong | Right |
|-------|-------|-------|
| `Button` component / instance | Ad-hoc `<button className="...">` on the page | `components/ui/button.tsx` (`Button`) — reuse or extend |
| `Badge` component / instance | Repeated span markup | `components/ui/badge.tsx` (`Badge`) — reuse or extend |

## Mapping tables

Tailwind spacing scale: **1 = 0.25rem = 4px** (default). Use the same number for `p-*`, `m-*`, `gap-*`, `px-*`, `py-*`, `space-*`, `size-*` where applicable.

### Spacing (padding / margin / gap)

| Figma px | Scale | Examples |
|----------|-------|----------|
| 0 | 0 | `p-0`, `gap-0` |
| 2 | 0.5 | `p-0.5` |
| 4 | 1 | `p-1`, `gap-1` |
| 6 | 1.5 | `p-1.5` |
| 8 | 2 | `p-2`, `gap-2` |
| 10 | 2.5 | `p-2.5` |
| 12 | 3 | `p-3`, `gap-3` |
| 14 | 3.5 | `p-3.5` |
| 16 | 4 | `p-4`, `gap-4` |
| 20 | 5 | `p-5`, `gap-5` |
| 24 | 6 | `p-6`, `gap-6` |
| 28 | 7 | `p-7` |
| 32 | 8 | `p-8`, `gap-8` |
| 36 | 9 | `p-9` |
| 40 | 10 | `p-10` |
| 48 | 12 | `p-12` |
| 64 | 16 | `p-16` |

Off-scale values (e.g. 18px, 22px): add a named spacing token in `@theme`, then use it. Do not use `p-[18px]`.

### Text sizes

Prefer default Tailwind type utilities when they match Figma:

| Figma size (approx) | Class |
|---------------------|-------|
| 12px | `text-xs` |
| 14px | `text-sm` |
| 16px | `text-base` |
| 18px | `text-lg` |
| 20px | `text-xl` |
| 24px | `text-2xl` |
| 30px | `text-3xl` |
| 36px | `text-4xl` |

Weight / leading: `font-medium`, `font-semibold`, `leading-tight`, `leading-snug`, etc. If Figma uses a size off this ramp, extend `--text-*` in `@theme` (e.g. `--text-caption`) and use `text-caption`.

### Border radius

This app defines radius from `--radius` (0.625rem / 10px) in `app/globals.css`:

| Intent | Class | Notes |
|--------|-------|-------|
| sm | `rounded-sm` | `calc(var(--radius) * 0.6)` |
| md | `rounded-md` | `calc(var(--radius) * 0.8)` |
| lg (default) | `rounded-lg` | `var(--radius)` |
| xl | `rounded-xl` | `calc(var(--radius) * 1.4)` |
| 2xl+ | `rounded-2xl` … `rounded-4xl` | theme scale |

Match Figma corner radius to the nearest named step. New product radii → extend `--radius-*` in `@theme`, then use `rounded-*`.

### Colors

Map fills and text colors to semantic tokens already wired in `@theme inline`:

| Role | CSS var | Examples |
|------|---------|----------|
| Page | `--background` / `--foreground` | `bg-background`, `text-foreground` |
| Card / popover | `--card`, `--popover` | `bg-card`, `text-card-foreground` |
| Primary / secondary / muted / accent | matching vars | `bg-primary`, `text-muted-foreground` |
| Destructive / border / input / ring | matching vars | `border-border`, `ring-ring` |
| Trip heat / paper | `--l0`…`--l4`, `--paper*` | `bg-l0`, `text-paper-ink` |

If Figma introduces a new semantic color, add `:root` + `.dark` values and a `--color-*` entry under `@theme inline`, then use `bg-*` / `text-*` / `border-*`. Never paste the Figma hex into components.

## Extend the theme (when no class matches)

1. Add the raw value on `:root` (and `.dark` when it differs).
2. Expose it under `@theme inline` so Tailwind generates utilities (`--color-*`, `--text-*`, `--radius-*`, `--spacing-*`, etc.).
3. Use the generated utility in components.
4. Prefer aligning Figma Variable **WEB code syntax** to the same `var(--token)` name.

Example pattern (illustrative):

```css
@theme inline {
  --text-caption: 0.6875rem; /* 11px — only if product needs it */
  --spacing-card: 1.125rem;  /* 18px — only if product needs it */
}

:root {
  /* keep semantic colors / radius here as today */
}
```

Then: `text-caption`, `p-card`, `gap-card` — not `text-[11px]` / `p-[18px]`.

## Figma file structure (for good MCP)

Priority order:

1. **Variables (tokens)** — primitives + semantic aliases; modes for light/dark; scopes set correctly; WEB code syntax = `var(--token)` matching `app/globals.css`.
2. **Text styles** — type ramp; color on text via Variables.
3. **Effect styles** — elevations / shadows used in product.
4. **Color styles** — deprioritized; new work binds to Variables.
5. **Components** — Auto Layout + variants; semantic layer names; Variable-bound properties.
6. **Code Connect** — map to `components/ui/*` (and app components) so MCP injects real imports.
7. **Screen frames** — one frame per state; mobile-first (~390); nested instances only; Dev Mode notes for behavior MCP cannot see.

### What MCP consumes

| Figma asset | Effect |
|-------------|--------|
| Variables on selection | `get_variable_defs` → real token names |
| Components + Code Connect | `get_design_context` wraps real imports |
| Auto Layout + names | Cleaner React / Tailwind structure |
| Screenshot of node | Visual QA target |
| Detached / absolute / unnamed | Hardcoded px, duplicate markup |

## Agent workflow

1. Load official **figma-design-to-code** (required before `get_design_context`).
2. Load **tally-figma-to-code** and read this doc.
3. `create_session` on the file; call `get_design_context` (with screenshot) for the target node.
4. Inventory every spacing, type, radius, and color value from the design.
5. Map each value to an existing utility, or extend `app/globals.css` first.
6. Reuse / compose `components/ui/*` and existing barkada components; translate absolute MCP soup into flex / Auto Layout equivalents.
7. Verify only the requested screen against the screenshot; fix token and asset mismatches before finishing.

## Anti-patterns

- Keeping old product UI the Figma frame does not show (estimators, attention lists, mascots, etc.)
- Hardcoded hex / px on production frames or in generated classNames when a Variable or utility exists
- Detached instances on the “final” screen
- No Auto Layout → absolute positioning in code
- `Frame 1287` / unnamed layers
- Variant explosion; inventing hex; shipping `p-[24px]` instead of `p-6` or a theme extension
- Copying MCP output verbatim without mapping to this repo’s tokens and components

## Legacy note

Older app code may still use arbitrary sizes (e.g. `text-[10px]`). **New Figma ports must follow the hard law.** Cleaning legacy arbitrary classes is a separate task.
