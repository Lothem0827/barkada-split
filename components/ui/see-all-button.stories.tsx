import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { SeeAllButton } from "./see-all-button"

const meta = preview.meta({
  component: SeeAllButton,
  args: {
    label: "See all",
    onClick: fn(),
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "See all" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
