---
name: tally-figma-to-code
description: >
  Tally/barkada-split only. Use when implementing, building, porting, or converting
  a Figma design into code in this repo; design-to-code; Figma URL + UI work; matching
  Figma padding/spacing/type/radius/colors to Tailwind v4 classes; turning Figma components
  (Button, Badge, etc.) into real code components. Enforces no hardcoded or arbitrary values
  — map to utilities (e.g. 24px → p-6) or extend app/globals.css @theme.
---

# Tally Figma → code

## Before any Figma MCP call

1. Load the official **figma-design-to-code** skill (required before `get_design_context`).
2. Read [`docs/FIGMA-TO-CODE.md`](../../../docs/FIGMA-TO-CODE.md) — full mapping tables and workflow.
3. Inspect `app/globals.css` and `components/ui/*` before editing.

## Mandatory checklist

- [ ] **Match Figma only** — screen matches the selected frame screenshot; no leftover out-of-frame chrome/features.
- [ ] Every Figma padding, margin, gap, text size, radius, and color maps to a **named** Tailwind class.
- [ ] Example: Figma padding **24px** → `p-6` (not `p-[24px]`, not inline styles).
- [ ] No new arbitrary utilities (`text-[14px]`, `rounded-[12px]`, `gap-[18px]`, hex in className).
- [ ] Prefer semantic tokens: `bg-background`, `text-muted-foreground`, `bg-l0`, `rounded-lg`, etc.
- [ ] Missing match → extend `@theme` / `:root` / `.dark` in `app/globals.css`, then use the new class.
- [ ] Figma components / instances → real code components (reuse or create); no one-off button/badge markup.
- [ ] Map Figma variants (`Size`, `Variant`, `State`) to component props / `cva` variants.
- [ ] Land on `/design-system` (panel + nav). Stateful UI: `InteractiveRow` first, then static state rows.
- [ ] Reuse shadcn / existing components; translate MCP absolute layout into project flex/layout.
- [ ] Verify against the design screenshot; fix token mismatches before finishing.

## Hard law (verbatim)

**Always match Figma only.** Implement the selected frame’s visible structure, components, copy, and hierarchy. Do not retain, re-skin, or graft existing app chrome/features that the frame does not show (unless the user explicitly overrides for that task). Wire interactions to existing product actions when a control exists; omit controls the frame omits.

Never hardcode design values in JSX/CSS for Figma ports. If it does not have a matching Tailwind class, configure Tailwind and extend the design system in `app/globals.css` — do not ship arbitrary values.

Any component in Figma must be converted as a component in code too (Button, Badge, Input, Tabs, and the rest). Reuse `components/ui/*` or `components/barkada/*` when a match exists; otherwise create one, then use it. Do not inline duplicate markup for the same Figma component.
