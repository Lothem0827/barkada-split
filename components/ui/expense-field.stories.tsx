import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { ExpenseField } from "./expense-field"

const meta = preview.meta({
  component: ExpenseField,
  args: {
    icon: "expenses",
    label: "Add description",
    onClick: fn(),
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-screen px-4">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("Add description")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Add description" }))
    await expect(args.onClick).toHaveBeenCalled()
  },
})
