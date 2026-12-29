import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { ChevronIconButton } from "./icon-button"
import { QuickActionBanner, type QuickActionBannerSlide } from "./quick-action-banner"

const onNudge = fn()
const onApproval = fn()
const onConfirm = fn()

const items: QuickActionBannerSlide[] = [
  {
    key: "nudge",
    label: "Nudge",
    icon: "nudge",
    title: "Collect $300 debts\nacross 4 trips",
    subtitle: "Siargao Trip & Bantayan Escape",
    action: (
      <ChevronIconButton
        size="lg"
        aria-label="Open nudges"
        aria-expanded={undefined}
        className="-rotate-90"
        onClick={onNudge}
      />
    ),
  },
  {
    key: "approval",
    label: "Approval",
    icon: "review",
    iconClassName: "text-brand",
    title: "2 pending expenses\nwaiting for approval",
    subtitle: "Siargao Trip",
    action: (
      <ChevronIconButton
        size="lg"
        aria-label="Open approvals"
        aria-expanded={undefined}
        className="-rotate-90"
        onClick={onApproval}
      />
    ),
  },
  {
    key: "confirm",
    label: "Confirm",
    icon: "expenses",
    iconClassName: "text-brand",
    title: "Jigs marked “Jollibee”\n$500 as paid",
    subtitle: "Elyu Surf & Grill",
    action: (
      <ChevronIconButton
        size="lg"
        aria-label="Open confirmations"
        aria-expanded={undefined}
        className="-rotate-90"
        onClick={onConfirm}
      />
    ),
  },
]

const meta = preview.meta({
  component: QuickActionBanner,
  args: {
    lang: "en",
    "aria-label": "Quick actions",
    items,
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  decorators: [
    (Story) => (
      <div className="w-full">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(canvas.getByText("Nudge")).toBeVisible()
    await expect(canvas.getByText(/Collect \$300 debts/)).toBeVisible()
    const banner = canvasElement.querySelector('[data-slot="quick-action-banner"]')
    await expect(banner).toBeVisible()

    const region = canvas.getByRole("region", { name: "Quick actions" })
    await expect(region.getAttribute("aria-roledescription")).toBe("carousel")
    const slides = region.querySelectorAll('[data-slot="quick-action-banner"]')
    await expect(slides.length).toBe(3)
    await expect(slides[1].closest("[inert]")).not.toBeNull()
    await expect(
      slides[0].querySelector('button[aria-label="Quick action 1 of 3"]')?.getAttribute("aria-current")
    ).toBe("true")

    await userEvent.click(region)
    await userEvent.keyboard("{ArrowRight}")
    await expect(slides[0].closest("[inert]")).not.toBeNull()
    await expect(slides[1].closest("[inert]")).toBeNull()
    await expect(slides[2].closest("[inert]")).not.toBeNull()

    await userEvent.keyboard("{ArrowRight}")
    await expect(slides[2].closest("[inert]")).toBeNull()

    await userEvent.click(canvas.getByRole("button", { name: "Open confirmations" }))
    await expect(onConfirm).toHaveBeenCalled()
  },
})
