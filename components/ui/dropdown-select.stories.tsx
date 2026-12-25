import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DropdownSelect } from "./dropdown-select"

const meta = preview.meta({
  component: DropdownSelect,
  args: {
    label: "Siargao Trip",
    size: "lg",
    icon: true,
    tone: "success",
    onClick: fn(),
  },
  argTypes: {
    size: {
      control: "radio",
      options: ["lg", "md"],
    },
    tone: {
      control: "select",
      options: ["success", "destructive", "neutral"],
    },
    icon: {
      control: "boolean",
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
