import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { TripCard } from "./trip-card"

const meta = preview.meta({
  component: TripCard,
  args: {
    title: "Siargao Trip",
    joinCode: "SIAG-26",
    settledPercent: 20,
    balanceLabel: "You owed",
    balanceCents: 3050,
    totalLabel: "Total expense",
    totalCents: 14050,
  },
  globals: {
    backgrounds: { value: "surface" },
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
  play: async ({ canvas, canvasElement }) => {
    const card = canvasElement.querySelector('[data-slot="trip-card"]')
    await expect(card).toBeTruthy()
    await expect(card!.getBoundingClientRect().width).toBe(window.innerWidth)
    await expect(canvas.getByText("Siargao Trip")).toBeVisible()
    await expect(canvas.getByText("SIAG-26")).toBeVisible()
    await expect(canvas.getByText("20% settled")).toBeVisible()
    await expect(canvas.getByText("You owed")).toBeVisible()
    await expect(canvas.getByText("Total expense")).toBeVisible()
  },
})
