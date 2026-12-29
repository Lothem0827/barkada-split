import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { TallyButton } from "./tally-button"

const meta = preview.meta({
  component: TallyButton,
  args: {
    children: "Add new trip",
    onClick: fn(),
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "secondary", "neutral", "ghost", "link", "error"],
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
    await userEvent.click(canvas.getByRole("button", { name: "Add new trip" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
