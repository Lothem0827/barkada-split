import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DESIGN_ICONS } from "@/components/design-system/icons"
import { IconButton } from "./icon-button"

const meta = preview.meta({
  component: IconButton,
  args: {
    icon: "home",
    "aria-label": "Go to trip list",
    onClick: fn(),
  },
  argTypes: {
    icon: {
      control: "select",
      options: DESIGN_ICONS.map((item) => item.name),
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Go to trip list" })
    )
    await expect(args.onClick).toHaveBeenCalled()
  },
})
