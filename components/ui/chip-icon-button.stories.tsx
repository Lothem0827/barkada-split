import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DESIGN_ICONS } from "@/components/design-system/icons"
import { ChipIconButton } from "./chip-icon-button"

const meta = preview.meta({
  component: ChipIconButton,
  args: {
    icon: "expandProfileMenu",
    "aria-label": "Expand or collapse",
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["neutral", "ghost", "success", "destructive"],
    },
    icon: {
      control: "select",
      options: DESIGN_ICONS.map((icon) => icon.name),
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Expand or collapse" })
    )
    await expect(args.onClick).toHaveBeenCalled()
  },
})
