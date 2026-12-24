# Tokens

Primitive names and scales come from `node_modules/tailwindcss/theme.css`. Semantic tokens alias those primitives. Layers never bind to primitives or raw values.

Paper token names must match `^--[a-zA-Z0-9_-]+$`. Alias with `var(--other-token)`.

## Paper can store now

Types: `color`, `fontFamily`, `fontSize`, `fontWeight`, `letterSpacing`, `lineHeight`, `spacing`, `radius`, `opacity`, `container`, `breakpoint`.

Create only steps the file uses, plus `--color-white` / `--color-black` if used. Do not dump the full Tailwind palette.

Create order:

1. Semantic colors
2. Palette colors, neutrals first (`gray`, `slate`), then green, red, and any other family found in the audit
3. Other types, smallest value first

Paper `fontSize` and `spacing` values are px strings. Convert rem from theme.css at 16px root: `--text-xs` is `12px`, `--spacing-4` is `16px`.

## Color matching

The open Tally file paints Tailwind v3 hex. Tailwind v4 `theme.css` stores oklch. Match by Tailwind step name, not by copying Tally CSS extras.

If the painted value is the known v3 hex for a step, keep that step name. For the Paper primitive value, store that painted hex so finished screens do not shift. Record the v4 oklch from `theme.css` in the audit for the later CSS pass.

If the painted value is off-scale, snap to the nearest Tailwind step, list the snap, then bind.

Known map from the current file:

| Painted | Tailwind step | Notes |
| --- | --- | --- |
| `#FFFFFF` | `--color-white` | Page fill |
| `#F9FAFB` | `--color-gray-50` | `--text-color-light` / light fill |
| `#F3F4F6` | `--color-gray-100` | Neutral surface if present |
| `#E5E7EB` | `--color-gray-200` | Divider if present |
| `#D1D5DC` | `--color-gray-300` | `--text-color-muted` |
| `#99A1AF` | `--color-gray-400` | `--text-color-subtitle` |
| `#6A7282` | `--color-gray-500` | Secondary copy if present |
| `#030712` | `--color-gray-950` | Inverse fill |
| `#1E2939` | `--color-slate-800` | Snap. Exact `#1E293B` is unused. Used 163 times as heading |
| `#1E293B` | `--color-slate-800` | Tailwind v3 slate-800 hex |
| `#00A63E` | `--color-green-600` | Brand fill |
| `#008236` | `--color-green-700` | Brand text |
| `#E7000B` | `--color-red-600` | Error |
| `#DDDDDD` | unused | Current `--untitled`. Replace after real tokens exist |

Confirm every other painted color in the audit before creating its primitive.

## Type, spacing, radius

Type already in the file sits on the Tailwind default scale:

| px | Primitive |
| --- | --- |
| 12 | `--text-xs` |
| 14 | `--text-sm` |
| 16 | `--text-base` |
| 18 | `--text-lg` |
| 20 | `--text-xl` |
| 24 | `--text-2xl` |
| 30 | `--text-3xl` |
| 36 | `--text-4xl` |
| 48 | `--text-5xl` |

No `10px`, `11px`, `28px`, `32px`, or `44px` text was found. If a later frame uses one, snap to the nearest step and list it. Do not create `--text-2xs`, `--text-amount`, or `--text-welcome` in the design file.

Weights: `--font-weight-normal` `400`, `--font-weight-medium` `500`, `--font-weight-semibold` `600`, `--font-weight-bold` `700`.

Leading: `--leading-tight` `1.25`, `--leading-snug` `1.375`, `--leading-normal` `1.5`, `--leading-relaxed` `1.625`, `--leading-loose` `2`. If the file stores line-height in px, snap to the nearest Tailwind leading for that size and list it.

Families: `--font-sans` = Geist, `--font-mono` = Geist Mono, `--font-display` = Mint Grotesk only because the file already uses it.

Spacing is the Tailwind 4px grid. `--spacing-1` = `4px`, `--spacing-2` = `8px`, `--spacing-4` = `16px`, `--spacing-6` = `24px`, `--spacing-8` = `32px`. Size roles alias spacing. There is no separate size primitive.

Radius follows Tailwind v4, not the app `--radius` 10px scale:

| Step | px |
| --- | --- |
| `--radius-xs` | 2 |
| `--radius-sm` | 4 |
| `--radius-md` | 6 |
| `--radius-lg` | 8 |
| `--radius-xl` | 12 |
| `--radius-2xl` | 16 |
| `--radius-3xl` | 24 |
| `--radius-4xl` | 32 |
| `--radius-full` | pill / 9999 |

`12px` radius in the file is `--radius-xl`. Buttons use `--radius-full`. Phone artboard `40px` stays chrome.

Opacity uses Tailwind steps: `--opacity-50`, `--opacity-75`, `--opacity-100`, plus any other step the file uses.

## Semantic starter set

Minimum aliases. Add more when a repeating role appears.

Color:

- `--text-color-heading` → `--color-slate-800`
- `--text-color-subtitle` → `--color-gray-400`
- `--text-color-muted` → `--color-gray-300`
- `--text-color-light` → `--color-gray-50`
- `--text-color-brand` → `--color-green-700`
- `--text-color-error` → `--color-red-600`
- `--surface-page` → `--color-white`
- `--fill-brand` → `--color-green-600`
- `--fill-inverse` → `--color-gray-950`
- `--card-stroke`, `--stroke-divider`, `--icon-brand`, `--icon-sub` → the Tailwind step that role actually uses

Type recipes, because Paper has no composite text style:

- `--type-heading-page-family` → `--font-sans`
- `--type-heading-page-size` → the Tailwind step that role uses
- `--type-heading-page-weight` → `--font-weight-bold` or the weight that role uses
- `--type-heading-page-leading` → `--leading-tight` or the leading that role uses
- Same split for `--type-card-title-*`, `--type-body-*`, `--type-caption-*`, `--type-amount-*`

Spacing, radius, opacity, size:

- `--card-padding`, `--input-padding-x`, `--button-padding-x` → `--spacing-6` when the file uses `24px`
- `--button-padding-y` → `--spacing-4` when the file uses `16px`
- `--inline-gap` → `--spacing-2` when the file uses `8px`
- `--section-gap` → `--spacing-8` when the file uses `32px`
- `--button-radius` → `--radius-full`
- `--badge-radius` → `--radius-full`
- `--avatar-radius` → `--radius-xl`
- `--card-radius` → the Tailwind radius that role uses
- `--disabled-opacity` → `--opacity-50`
- `--overlay-backdrop-opacity` → `--opacity-75`
- `--icon-size-inline` → `--spacing-4`
- `--button-height-md` → `--spacing-10` when height is `40px`
- `--avatar-size-lg` → `--spacing-12` when size is `48px`

Confirm each alias against computed styles. Do not guess a step the audit did not measure.

## Bind rules

- `update_styles` and component `style` objects use semantic vars only.
- Example: `color: var(--text-color-heading)`, `background: var(--surface-page)`, `padding: var(--card-padding)`, `gap: var(--inline-gap)`, `borderRadius: var(--button-radius)`, `fontSize: var(--type-card-title-size)`, `fontWeight: var(--type-card-title-weight)`.
- SVG `fill` / `stroke` use semantic vars too.
- Do not bind `--color-slate-800` or `--spacing-4` on a layer.
- Do not leave raw hex or raw px on cleaned UI, except device chrome.
- A one-off override on an instance is allowed only for a true one-off. Say so in the QA report.

## Document now, apply in CSS later

Paper cannot store these. Put the two-tier names here. Do not fake them as spacing or color tokens.

| Kind | Primitive | Semantic examples |
| --- | --- | --- |
| Border width | `--border-0`, `--border`, `--border-2` | `--card-stroke-width`, `--input-focus-ring-width` |
| Shadow | `--shadow-sm`, `--shadow-md` | `--card-shadow` |
| Z-index | `--z-10`, `--z-20`, `--z-50` | `--z-sticky-nav`, `--z-modal` |
| Motion | `--duration-100`, `--duration-200`, `--ease-out`, `--ease-in-out` | `--hover-duration`, `--modal-enter-duration`, `--toast-easing` |

Do not use `z-100` or `ease-spring` unless Tailwind later adds them.

## Later CSS pass

After the user approves design-file QA, map semantic roles to named Tailwind classes and existing `app/globals.css` tokens. Missing matches extend `@theme`. Do not ship arbitrary utilities. The later CSS pass may adopt v4 oklch for the same Tailwind step names. Do not start that pass during design-file cleanup.
