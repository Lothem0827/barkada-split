import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { NotificationRow } from "./notification-row"

const meta = preview.meta({
  component: NotificationRow,
  args: {
    title: "Mel owes $200\nin Bantayan Escape",
    detail: "Siargao Trip & Bantayan Escape",
    actionLabel: "Nudge",
    onAction: fn(),
  },
  globals: {
    backgrounds: { value: "surface" },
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
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const row = canvasElement.querySelector('[data-slot="notification-row"]')
    await expect(row).toBeTruthy()
    await expect(row!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    await expect(canvas.getByText(/Mel owes \$200/)).toBeVisible()
    await expect(
      canvas.getByText("Siargao Trip & Bantayan Escape")
    ).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Nudge" }))
    await expect(args.onAction).toHaveBeenCalled()
  },
})
