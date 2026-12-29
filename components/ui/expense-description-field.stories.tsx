import { expect, fireEvent, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { ExpenseDescriptionField } from "./expense-description-field"

const meta = preview.meta({
  component: ExpenseDescriptionField,
  args: {
    placeholder: "Add description",
    onSave: fn(),
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full px-4">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByPlaceholderText("Add description")
    await expect(input).toBeVisible()
    await fireEvent.change(input, { target: { value: "Jollibee" } })
    await expect(canvas.getByText("What is it?")).toBeVisible()
    await expect(canvas.getByText("8/20")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await expect(canvas.getByRole("button", { name: "Saving" })).toBeVisible()
    await expect(args.onSave).toHaveBeenCalledWith("Jollibee")
    const clear = await canvas.findByRole("button", { name: "Clear description" })
    await userEvent.click(clear)
    await expect(canvas.getByPlaceholderText("Add description")).toBeVisible()
  },
})
