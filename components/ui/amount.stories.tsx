import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { Amount } from "./amount"

const meta = preview.meta({
  component: Amount,
  args: {
    children: "₱191.67",
    tone: "primary",
  },
  argTypes: {
    tone: {
      control: "radio",
      options: ["default", "primary", "error"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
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
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("₱191.67")).toBeVisible()
    const amount = canvasElement.querySelector('[data-slot="amount"]')
    await expect(amount).toBeTruthy()
    await expect(amount).toHaveAttribute("data-tone", "primary")
  },
})
