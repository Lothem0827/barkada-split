import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DESIGN_ICONS, DesignIcon } from "@/components/design-system/icons"
import { TallyButton } from "./tally-button"

const iconMapping = {
  none: null,
  ...Object.fromEntries(
    DESIGN_ICONS.map((icon) => [icon.name, <DesignIcon name={icon.name} />])
  ),
}

const meta = preview.meta({
  component: TallyButton,
  args: {
    children: "Add new trip",
    icon: "plus",
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "primary",
        "secondary",
        "neutral",
        "success",
        "ghost",
        "outline",
        "destructive",
      ],
    },
    size: {
      control: "radio",
      options: ["xxs", "sm", "md", "lg"],
    },
    iconPosition: {
      control: "radio",
      options: ["left", "right"],
    },
    icon: {
      control: "select",
      options: ["none", ...DESIGN_ICONS.map((icon) => icon.name)],
      mapping: iconMapping,
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add new trip" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
