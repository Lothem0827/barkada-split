import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { TallyAvatar } from "./tally-avatar"

const meta = preview.meta({
  component: TallyAvatar,
  args: {
    name: "Mel Rose",
    size: "md",
  },
  argTypes: {
    size: {
      control: "radio",
      options: ["xs", "sm", "md", "default", "lg"],
    },
    stroke: {
      control: "boolean",
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("M")).toBeVisible()
  },
})
