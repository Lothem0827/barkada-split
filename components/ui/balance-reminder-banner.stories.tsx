import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { BalanceReminderBanner } from "./balance-reminder-banner"

const meta = preview.meta({
  component: BalanceReminderBanner,
  args: {
    text: "Mel, Bayad muna tayo \nbago mag-seen zone!",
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
  play: async ({ canvas, canvasElement }) => {
    const banner = canvasElement.querySelector(
      '[data-slot="balance-reminder-banner"]'
    )
    await expect(banner).toBeTruthy()
    await expect(banner!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    await expect(canvas.getByText(/Mel, Bayad muna tayo/)).toBeVisible()
  },
})
