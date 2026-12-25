import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { ExpenseSummarySheet } from "./expense-summary-sheet"

const meta = preview.meta({
  component: ExpenseSummarySheet,
  args: {
    title: "Jollibee",
    amountCents: 30_000,
    photos: ["/expenses/burger.jpg"],
    payerName: "Mel",
    methodLabel: "Even Split",
    shares: [
      { id: "mel", name: "Mel", cents: 8_800 },
      { id: "carl", name: "Carl", cents: 8_800 },
      { id: "pals", name: "Pals", cents: 8_800 },
    ],
    onDelete: fn(),
    onEdit: fn(),
  },
  globals: {
    backgrounds: { value: "background" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-screen">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("Jollibee")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
    await expect(args.onEdit).toHaveBeenCalled()
  },
})
