import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { ExpenseRow } from "./expense-row"

const meta = preview.meta({
  component: ExpenseRow,
  args: {
    title: "Burger",
    detail: "Carl paid • Even split",
    amount: "₱10.00",
    src: "/expenses/burger.jpg",
  },
  globals: {
    backgrounds: { value: "background" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector('[data-slot="expense-row"]')
    await expect(row).toBeTruthy()
    await expect(row!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    await expect(canvas.getByText("Burger")).toBeVisible()
    await expect(canvas.getByText("Carl paid • Even split")).toBeVisible()
    await expect(canvas.getByText("₱10.00")).toBeVisible()
  },
})

export const Pending = meta.story({
  args: {
    title: "Beach Entrance",
    detail: "Carl paid • Even split",
    amount: "₱10.00",
    src: "/expenses/beach.jpg",
    pending: true,
    onApprove: fn(),
    onReject: fn(),
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("Beach Entrance")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Reject" }))
    await expect(args.onReject).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole("button", { name: "Approve" }))
    await expect(args.onApprove).toHaveBeenCalled()
  },
})
