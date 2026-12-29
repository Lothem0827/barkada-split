import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { AmountHeroInner } from "./amount-hero-inner"

const meta = preview.meta({
  component: AmountHeroInner,
  args: {
    variant: "owed",
    amountCents: 1_000,
    sideCents: 19_167,
    settledPercent: 20,
    settledCount: 2,
    memberCount: 5,
    onSelect: fn(),
    onAction: fn(),
  },
  argTypes: {
    variant: {
      control: "radio",
      options: ["total", "owed", "owe"],
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full bg-surface">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const hero = canvasElement.querySelector('[data-slot="amount-hero-inner"]')
    await expect(hero).toBeTruthy()
    await expect(hero!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    await userEvent.click(
      canvas.getByRole("button", { name: "You’re owed" })
    )
    await expect(args.onSelect).toHaveBeenCalled()
    await userEvent.click(
      canvas.getByRole("button", { name: "Remind group" })
    )
    await expect(args.onAction).toHaveBeenCalled()
  },
})
