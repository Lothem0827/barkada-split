import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { DesignIcon } from "@/components/design-system/icons"
import { TripCodeBadge } from "./trip-code-badge"

const meta = preview.meta({
  component: TripCodeBadge,
  args: {
    text: "SIAG-26",
    icon: <DesignIcon name="link" />,
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["muted", "dark"],
    },
  },
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Muted = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("SIAG-26")).toBeVisible()
  },
})

export const Dark = meta.story({
  args: {
    variant: "dark",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("SIAG-26")).toBeVisible()
  },
})
