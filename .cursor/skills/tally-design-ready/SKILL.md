---
name: tally-design-ready
description: >
  Tally/barkada-split only. Cleans messy Paper frames, applies a Tailwind-base
  two-tier token system, extracts repeating layouts into components, and builds a UI kit.
  Use for Paper cleanup, messy frames, naming convention, design tokens, Tailwind
  base, primitive/semantic alias, heading/muted/fill/stroke, extract components, UI kit,
  design-system ready, or sync after QA. Does not edit app CSS or /design-system until
  the user approves Paper QA.
---

# Tally design-ready

Turn messy Tally designs into named, token-bound frames, Paper components, and a UI kit. Primitive tokens are Tailwind default scales. Semantic tokens alias those primitives by role. Layers and components bind to semantic tokens only.

Read the companion files for the pass you are on:

- Names: [naming.md](naming.md)
- Tokens: [tokens.md](tokens.md)
- Components, UI kit, and later code sync: [components.md](components.md)

## Hard limits

- This skill is Tally-only. Do not put `paper` / `Paper` in skill, file, component, page, artboard, or export names. Receipt `--paper*` CSS tokens stay as-is.
- Writing or updating this skill does not edit the design file, `app/globals.css`, or `/design-system`.
- A cleanup run edits the design file only. Do not link components or edit repo code until the user approves design-file QA.
- Do not restyle layout, copy, or illustration unless the user asks. The only allowed value change is snapping an off-Tailwind value to the nearest Tailwind primitive, after the audit lists it.
- Do not invent custom primitives such as `--text-amount`, `--space-card`, or `--radius-header`.
- Do not copy Tally CSS extras into design-file primitives: `--text-heading`, `--text-2xs`, `--text-amount`, `--text-welcome`, or the app `--radius` 10px scale. Primitives follow `node_modules/tailwindcss/theme.css`.
- Phone artboard radius `40px` is device chrome, not a UI token.
- Do not delete hidden leftovers without asking.
- Paper cannot store border width, shadow, z-index, or motion as tokens. Document those names in [tokens.md](tokens.md) for the later CSS pass. Do not fake them as spacing or color tokens.

## Before any design-file tool call

1. Load the design-tool guide `paper-mcp-instructions`.
2. Before extracting or writing components, also load `components/extracting`, `components/creating`, and `components/using`.
3. Always pass the open Tally file id. Current file: `01M8KN43KX38167YHCYJXGGS0N`.
4. Call `get_basic_info` first. Then `get_tokens`, `get_tree_summary`, screenshots, `get_computed_styles`, and `find_nodes` as needed.
5. When finished mutating nodes, call `finish_working_on_nodes`.

## Token law

```
Tailwind default scales → primitive tokens → semantic aliases → layers and components
```

- Primitives use Tailwind names and steps. Never bind primitives to UI.
- Semantic tokens are named by role, even when two roles share one primitive.
- Changing one semantic alias must not change another role.
- Layers and component code use semantic vars only: `color: var(--text-color-heading)`, `padding: var(--card-padding)`, `borderRadius: var(--button-radius)`.
- Bind SVG `fill` and `stroke` the same way.
- Dark mode and compact density later change primitive values or semantic aliases, not layers. The design file currently stores one value per token.

On-scale painted values keep that Tailwind step. Off-scale values snap to the nearest Tailwind step. Tally heading `#1E2939` maps to `--color-slate-800`. Tally buttons map to `--radius-full`. In Tailwind v4, `--radius-md` is `6px` and `--radius-lg` is `8px`.

Create only the Tailwind steps the file uses. Paper create order: semantic colors first, then palette, neutrals first. Other types: smallest value first. Alias with `var(--other-token)`.

## Workflow

Rerun as an incremental audit when the user adds frames. Do not rebuild a cleaned file from scratch.

First cleanup target: **New UI**, then Current UI kit frames, then the rest of Current UI.

Copy this checklist:

```
- [ ] Pass 0 Audit (read only)
- [ ] Show rename map, token map, snaps, and component map. Wait for approval
- [ ] Pass 1 File hygiene
- [ ] Pass 2 Layer names
- [ ] Pass 3 Primitive tokens
- [ ] Pass 4 Semantic tokens
- [ ] Pass 5 Bind
- [ ] Pass 6 Extract components
- [ ] Pass 7 UI kit page
- [ ] Pass 8 QA. Stop for user approval
- [ ] Pass 9 Code sync only after the user approves QA
```

### Pass 0 — Audit (read only)

Inventory names, raw values, repeating layouts, and Current UI kit frames. Map every painted value to a Tailwind primitive. List snaps, proposed semantic roles, and the component set with variants. Prefer New UI as source of truth when Current UI and New UI show the same piece in different looks.

Do not mutate the file in this pass.

### Pass 1 — File hygiene

Give every artboard a unique name from the screenshot state, not the current label. Flag hidden leftovers such as `SettleBalanceButton`. Do not delete without asking.

### Pass 2 — Layer names

Rename `Frame N`, generic `Text`, and leftover `Button` copies to role names. Keep names under 50 characters. Follow [naming.md](naming.md).

### Pass 3 — Primitive tokens

Create Tailwind primitives for steps in use. Replace `--untitled` once a real token exists. Follow [tokens.md](tokens.md).

### Pass 4 — Semantic tokens

Create role aliases onto Tailwind primitives. One role, one token. Add a semantic token when a repeating role appears.

### Pass 5 — Bind

`update_styles` with semantic vars only. If a snap changes a painted value, apply the Tailwind value through the semantic token.

### Pass 6 — Extract components

After tokens are bound, extract repeating layouts into design-file components and replace copies with instances. Follow [components.md](components.md). Write dependencies first. Replace one copy, screenshot before and after, then replace the rest, including copies on screens you are not otherwise changing.

### Pass 7 — UI kit

Add page `UI kit`. Overview artboard first, then one artboard per group. Kit samples are instances of the same components used on screens.

### Pass 8 — QA

Screenshot the overview, each kit group, and every screen that now uses instances. Report leftover hand-built copies, overrides, unbound raw values, leftover `Frame N`, snaps applied, and CSS-later tokens that were documented but not created. Stop and wait for the user.

### Pass 9 — Code sync

Only after the user approves QA. Follow [components.md](components.md) and [docs/FIGMA-TO-CODE.md](../../../docs/FIGMA-TO-CODE.md), with the design file as source. Do not restyle finished app screens unless the user asks. After UI changes, tell the user: Use the /ui-review skill to see the changed components in Storybook.

## Definition of done (design file)

- Artboard and layer names follow [naming.md](naming.md). No `Frame N` leftovers on cleaned screens.
- Tailwind primitives exist for every in-use step. Semantic aliases exist for every repeating role.
- Layers and components bind to semantic tokens only. No raw hex or raw px on cleaned UI, except device chrome.
- Repeating layouts are component instances. Kit page shows every component default, variant, and state.
- QA report is delivered. Code, CSS, Storybook, and `/design-system` are still untouched.

## Out of scope unless the user asks later

- Visual restyle beyond snapping off-Tailwind values
- Dark mode or compact density modes in the design file
- Creating design-file tokens for border width, shadow, z-index, or motion
- Copying Tally CSS custom type/radius extras into primitives
- Code, CSS, Storybook, or `/design-system` edits before QA approval
- Rebuilding live app screens from the kit before the user asks
