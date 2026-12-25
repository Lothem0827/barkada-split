import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { TallyBadge } from "./tally-badge"

const meta = preview.meta({
  component: TallyBadge,
  args: {
    children: "Text",
    variant: "neutral",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["success", "error", "warning", "neutral"],
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Text")).toBeVisible()
  },
})
