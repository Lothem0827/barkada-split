import { useState } from "react"
import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { BottomNavigationBar } from "./bottom-navigation-bar"
import type { TripTab } from "./trip-tab-navigation"

const meta = preview.meta({
  component: BottomNavigationBar,
  args: {
    value: "expense",
    addLabel: "Add expense",
    onValueChange: fn(),
    onAdd: fn(),
  },
  argTypes: {
    value: {
      control: "radio",
      options: ["expense", "settle", "friends"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  render: function Render(args) {
    const [value, setValue] = useState<TripTab>(args.value)
    return (
      <BottomNavigationBar
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          args.onValueChange?.(next)
        }}
      />
    )
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Settle" }))
    await expect(args.onValueChange).toHaveBeenCalledWith("settle")
    await expect(canvas.getByRole("button", { name: "Settle" })).toHaveAttribute(
      "aria-current",
      "page"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Add expense" }))
    await expect(args.onAdd).toHaveBeenCalled()
  },
})
