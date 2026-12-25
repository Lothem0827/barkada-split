import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { MemberCountBadge } from "./member-count-badge"

const meta = preview.meta({
  component: MemberCountBadge,
  args: {
    label: "4 friends",
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("4 friends")).toBeVisible()
  },
})
