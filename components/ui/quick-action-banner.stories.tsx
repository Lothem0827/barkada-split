import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { QuickActionBanner } from "./quick-action-banner"

const meta = preview.meta({
  component: QuickActionBanner,
  args: {
    kindLabel: "Nudge",
    icon: "nudge",
    iconClassName: "text-icon-nudge",
    remainingCount: 2,
    totalCount: 4,
    title: "Collect $300 debts\nacross 4 trips",
    subtitle: "Siargao Trip & Bantayan Escape",
    onAction: fn(),
  },
  argTypes: {
    icon: {
      control: "select",
      options: ["nudge", "review", "expenses"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("Nudge")).toBeVisible()
    await expect(canvas.getByText("2 of 4 left")).toBeVisible()
    await expect(canvas.getByText(/Collect \$300 debts/)).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Chevron right" }))
    await expect(args.onAction).toHaveBeenCalled()
  },
})
