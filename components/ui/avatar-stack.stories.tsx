import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { AvatarStack } from "./avatar-stack"

const meta = preview.meta({
  component: AvatarStack,
  args: {
    avatars: [
      { name: "Ana" },
      { name: "Bea" },
      { name: "Carlo" },
      { name: "Dino" },
      { name: "Eve" },
      { name: "Faye" },
      { name: "Gio" },
    ],
    max: 4,
    size: "xs",
  },
  argTypes: {
    max: {
      control: "number",
    },
    size: {
      control: "radio",
      options: ["xs", "sm", "default", "lg"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("A")).toBeVisible()
    await expect(canvas.getByText("B")).toBeVisible()
    await expect(canvas.getByText("C")).toBeVisible()
    await expect(canvas.getByText("D")).toBeVisible()
    await expect(canvas.getByText("+3")).toBeVisible()
    await expect(canvas.queryByText("E")).toBeNull()

    const first = canvas.getByText("A")
    const last = canvas.getByText("D")
    const overflow = canvas.getByText("+3")
    await expect(Number(last.style.zIndex)).toBeGreaterThan(
      Number(first.style.zIndex)
    )
    await expect(Number(overflow.style.zIndex)).toBeGreaterThan(
      Number(last.style.zIndex)
    )
  },
})
