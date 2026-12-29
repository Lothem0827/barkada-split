import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { Button } from "./button"

const meta = preview.meta({
  component: Button,
  args: {
    children: "Text",
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "default",
        "primary",
        "outline",
        "secondary",
        "ghost",
        "destructive",
        "link",
      ],
    },
    size: {
      control: "radio",
      options: ["sm", "md", "lg"],
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Text" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
