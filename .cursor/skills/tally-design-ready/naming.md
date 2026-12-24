# Naming

Keep every page, artboard, layer, and component name under 50 characters. Do not use `paper` / `Paper` in any of those names.

## Pages

| Page | Purpose |
| --- | --- |
| `New UI` | Latest product screens |
| `Current UI` | Previous screens and loose kit frames |
| `UI kit` | Token strip, overview, and component groups |

Do not rename product pages unless the user asks. Add `UI kit` during the kit pass.

## Artboards

Name from the screenshot, not the current label. Duplicate labels are wrong even when the frames look similar.

Pattern: `/<route> -- <state>`

Known New UI corrections:

| Current label | Screenshot state | Name |
| --- | --- | --- |
| `/home -- owed` (balance owed) | Home, owed | `/home -- owed` |
| `/home -- owed` (settled copy) | Home, settled | `/home -- settled` |
| `/home -- owed` (empty) | Home, empty | `/home -- empty` |
| `/home -- owed` (owe copy) | Home, owe | `/home -- owe` |
| `/home /trips -- see all` (trips list) | Trips | `/trips -- see all` |
| `/home /trips -- see all` (notifications) | Notifications | `/notifications` |

Current UI screens keep route names such as `/home` and `/expense`. Loose kit frames that are not phone screens use the component name: `Button`, `TripCard`, `Header`.

Kit artboards:

- `UI kit / Overview`
- `UI kit / Tokens`
- `UI kit / Actions`
- `UI kit / Chrome`
- `UI kit / Feedback`
- `UI kit / Data`
- `UI kit / Inputs`
- `UI kit / Other`
- `UI kit / Button` and the same pattern for a component that needs its own variant board

## Layers

Use role names already present in the file when they are correct: `TopNavigation`, `DashboardHeader`, `MetricLabel`, `BalanceAmount`, `TripActionsDock`, `TripActionsBar`.

Replace leftovers:

| Bad | Good |
| --- | --- |
| `Frame 176`, `Frame 199`, `Frame 154`, `Frame 16` | Role of that group: `BalanceHero`, `TripList`, `HeaderRow` |
| Generic `Text` | `ButtonLabel`, `SectionTitle`, `HelperText` |
| `Property 1=Expense` | `ExpenseRow` or the real role |
| `ChenvronButton` | `ChevronButton` |
| `toggle` | `Toggle` |
| `Icon / Plus` | Keep if it is the icon role; otherwise `PlusIcon` |

Component internals use sentence case in `layer-name`, for example `Button label`. Screen layers may keep PascalCase role names already used in Current UI.

Hidden leftovers keep a clear name and stay hidden until the user says to delete them.

## Components

PascalCase. One component, one name, used on screens and on the kit.

Starter names: `Button`, `IconButton`, `ChevronButton`, `SettleBalanceButton`, `StatusBar`, `DashboardHeader`, `Header`, `TripActionsDock`, `TripTabNavigation`, `Badge`, `BalanceReminderBanner`, `PendingPaymentBanner`, `PendingMembersBanner`, `BalanceSummary`, `TripCard`, `AmountDisplay`, `ExpenseSummaryRow`, `ItemListCard`, `SelectChipOption`, `DropdownSelect`, `Toggle`, `Avatar`, `TripCodeBadge`, `SectionHeaderLabel`, `MemberCountBadge`, `DetailsAccordion`, `QuickActionBanner`, `AdmissionExpenseCard`, `BalanceSummaryPanel`.

Props: `variant`, `size`, `state`, `tone`. `BalanceSummary` uses `state`: `owed | settled | owe | empty`.

Code exports may differ. Design-file `Button` may link to repo `TallyButton` after QA. Do not rename the app to match the design file blindly.

## Primitive tokens

Tailwind names only:

- Color: `--color-white`, `--color-gray-400`, `--color-slate-800`, `--color-green-600`
- Type: `--text-sm`, `--font-weight-semibold`, `--leading-tight`, `--tracking-wide`
- Family: `--font-sans`, `--font-mono`, `--font-display` only if Mint Grotesk is present
- Spacing: `--spacing-2`, `--spacing-4`, `--spacing-6`
- Radius: `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-full`
- Opacity: `--opacity-50`, `--opacity-75`, `--opacity-100`

No `--text-amount`, `--space-card`, `--radius-header`, or other custom primitives.

## Semantic tokens

Name by role, never by appearance.

- Text: `--text-color-heading`, `--text-color-subtitle`, `--text-color-muted`, `--text-color-light`, `--text-color-brand`, `--text-color-error`
- Surface and fill: `--surface-page`, `--fill-brand`, `--fill-inverse`
- Stroke: `--card-stroke`, `--stroke-divider`
- Icon: `--icon-brand`, `--icon-sub`
- Type recipes, one token per property: `--type-heading-page-family`, `--type-heading-page-size`, `--type-heading-page-weight`, `--type-heading-page-leading`. Same split for `--type-card-title-*`, `--type-body-*`, `--type-caption-*`, `--type-amount-*`
- Spacing: `--card-padding`, `--input-padding-x`, `--button-padding-x`, `--button-padding-y`, `--section-gap`, `--inline-gap`
- Radius: `--button-radius`, `--card-radius`, `--badge-radius`, `--avatar-radius`
- Opacity: `--disabled-opacity`, `--overlay-backdrop-opacity`
- Size, aliasing spacing: `--icon-size-inline`, `--button-height-md`, `--avatar-size-lg`

Same primitive, different roles, separate semantic tokens. `--text-color-heading` and `--card-stroke` may both alias `--color-slate-800`.
