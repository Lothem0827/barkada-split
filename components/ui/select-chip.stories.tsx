import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { SelectChip } from "./select-chip"

const meta = preview.meta({
  component: SelectChip,
  args: {
    text: "All",
    selected: false,
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "radio",
      options: ["default", "name"],
    },
    size: {
      control: "radio",
      options: ["lg", "md"],
    },
    tone: {
      control: "radio",
      options: ["brand", "neutral"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "All" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
