import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DropdownSelect } from "./dropdown-select"

const meta = preview.meta({
  component: DropdownSelect,
  args: {
    label: "Siargao Trip",
    onClick: fn(),
  },
  argTypes: {
    size: {
      control: "radio",
      options: ["default", "large"],
    },
    iconPosition: {
      control: "radio",
      options: ["left", "right"],
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Siargao Trip" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
