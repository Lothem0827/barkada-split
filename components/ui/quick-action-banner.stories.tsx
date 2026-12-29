import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { QuickActionBanner } from "./quick-action-banner"
import { TallyButton } from "./tally-button"

const onAction = fn()

const meta = preview.meta({
  component: QuickActionBanner,
  args: {
    title: "Collect $300 debts\nacross 4 trips",
    subtitle: "Siargao Trip & Bantayan Escape",
    action: (
      <TallyButton variant="primary" size="sm" onClick={onAction}>
        Nudge
      </TallyButton>
    ),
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
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/Collect \$300 debts/)).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Nudge" }))
    await expect(onAction).toHaveBeenCalled()
  },
})
