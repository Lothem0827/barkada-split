import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { AmountCard } from "./amount-card"

const meta = preview.meta({
  component: AmountCard,
  args: {
    amount: "₱191.67",
    label: "How much? (₱)",
    onPhoto: fn(),
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-screen">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("₱191.67")).toBeVisible()
    await expect(canvas.getByText("How much? (₱)")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Add photo" }))
    await expect(args.onPhoto).toHaveBeenCalled()
  },
})
