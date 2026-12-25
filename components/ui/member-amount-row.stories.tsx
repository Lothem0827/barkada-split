import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { MemberAmountRow } from "./member-amount-row"

const meta = preview.meta({
  component: MemberAmountRow,
  args: {
    name: "Mel",
    value: "₱95.83",
    selected: true,
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-screen px-4">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Mel")).toBeVisible()
    await expect(canvas.getByText("₱95.83")).toBeVisible()
  },
})
