import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { GreetingBlock } from "./greeting-block"

const meta = preview.meta({
  component: GreetingBlock,
  args: {
    greeting: "Good morning,",
    name: "Mel Rose",
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Good morning,")).toBeVisible()
    await expect(canvas.getByText("Mel Rose")).toBeVisible()
  },
})
