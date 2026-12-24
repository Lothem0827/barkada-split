# Components and UI kit

Extract repeating layouts into design-file components after tokens are bound. Build the kit from instances of those components. Sync to code only after the user approves QA.

Before extract or write, load design-tool guides `components/extracting`, `components/creating`, and `components/using`. Before a breaking prop rename or split, load `components/breaking-changes`.

## Extract rules

- Find every hand-built copy across the file before changing anything. Search by name, shared style, or shared text.
- Compare copies. Shared structure goes in the component.
- One choice that changes several parts becomes one prop: `state`, `variant`, `size`, `tone`.
- Independently editable parts stay `children` or named slots, even when every copy uses the same parts.
- A one-off arrangement stays a frame.
- Write dependencies first: icon and button before dock and header.
- Insert with no props must look recognizable. Paper uses those defaults for the thumbnail.
- Replace one copy with an instance. Screenshot the screen before and after. Then replace the rest, including copies on screens you are not otherwise changing.
- Check each screen against the copies found at the start. Name counts alone cannot confirm the edit.
- Component styles use semantic tokens only.
- Prefer New UI as source of truth when Current UI and New UI show the same piece in different looks. Current UI-only pieces still become components if they repeat or already sit on the Current UI kit.
- Do not componentize phone chrome radius, unique illustrations, or status-bar decoration unless they repeat as the same layout.
- `StatusBar` may become a component when the same status row repeats. Keep it chrome, not a product control.

Do not restyle during extract. Match the source screenshot.

## Variant vs slot

Use a prop when the designer is choosing a state of the same component. Use `children` or a named slot when the caller arranges or swaps content.

`BalanceSummary` keeps one component with `state`: `owed | settled | owe | empty`. Do not make four components for those screens.

`Button` keeps label and icon as editable content. Size and variant are props.

Paper components have no runtime state. Kit boards show each live state as a separate instance.

## Starter extract list

Confirm in the audit. Drop a name if the layout is unique. Add a name if a new repeat appears.

Actions: `Button`, `IconButton`, `ChevronButton` (fix `ChenvronButton`), `SettleBalanceButton`

Chrome: `StatusBar`, `DashboardHeader`, `Header`, `TripActionsDock`, `TripTabNavigation`

Feedback: `Badge`, `BalanceReminderBanner`, `PendingPaymentBanner`, `PendingMembersBanner`

Data: `BalanceSummary`, `TripCard`, `AmountDisplay`, `ExpenseSummaryRow`, `ItemListCard`

Inputs: `SelectChipOption`, `DropdownSelect`, `Toggle` (rename `toggle`)

Other Current UI kit frames, if the audit confirms reuse: `Avatar`, `TripCodeBadge`, `SectionHeaderLabel`, `MemberCountBadge`, `DetailsAccordion`, `QuickActionBanner`, `AdmissionExpenseCard`, `BalanceSummaryPanel`

Current UI kit frames are still loose artboards, not components. Turn confirmed ones into components, then place instances on the kit page.

## UI kit page

Page name: `UI kit`. Do not use `paper` / `Paper` in page, artboard, or component names.

Layout:

1. `UI kit / Overview` first. Every component default, grouped, PascalCase name under each sample.
2. `UI kit / Tokens`. Semantic color, type, spacing, and radius in use.
3. One artboard per group: Actions, Chrome, Feedback, Data, Inputs, Other.
4. Each component shows the default instance, then variant and state rows.
5. Kit samples are instances of the screen components, not redrawn copies.

Names match across kit, screens, and later code. Repo `TallyButton` may map from design-file `Button` through a verified link.

QA screenshots: overview, each group, and every screen that now uses instances. Report leftover hand-built copies, overrides, unbound raw values, and `Frame N` names. Stop for user approval.

## Code sync after QA

Do not call `set_component_link` and do not edit repo code until the user approves design-file QA.

After approval:

1. Verify each design-file component against a real export and a call site in this repo.
2. Link a match with `set_component_link`. Skip linking when the export cannot reproduce the design-file states. Linking does not sync changes.
3. Port unmatched kit components into code. Reuse `components/ui` and `components/barkada` when they already match.
4. New or updated UI lands on `/design-system` with a panel and nav link. Stateful UI gets `InteractiveRow` first, then static state rows, matching `components/design-system/section.tsx`.
5. Map every design-file value to a named Tailwind class. Missing matches extend `@theme` in `app/globals.css`. No arbitrary utilities. No raw hex in components.
6. Follow `docs/FIGMA-TO-CODE.md` mapping, with the design file as source instead of Figma. Also follow `.cursor/skills/tally-figma-to-code` mapping rules.
7. Each created or changed component gets Storybook stories. Load `/component-docs` and `/write-stories` before editing UI files.
8. Do not restyle finished app screens unless the user asks. Kit and tokens first. Rebuild a live screen from design-file instances only when the user asks.
9. After both sides match, refresh the component link. Carry forward path fields that still apply.

Never name new components, files, or exports with `paper` / `Paper`. Receipt `--paper*` tokens stay as-is.

After a visible UI change, tell the user: Use the /ui-review skill to see the changed components in Storybook.
