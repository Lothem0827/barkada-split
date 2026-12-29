import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { BalanceHero } from "./balance-hero"

const TRIPS = [
  { id: "siargao", name: "Siargao Trip", netCents: 19167, totalCents: 480000 },
  { id: "elyu", name: "Elyu Trip", netCents: 4800, totalCents: 120000 },
  { id: "baguio", name: "Baguio Trip", netCents: -2050, totalCents: 80000 },
  { id: "bantayan", name: "Bantayan Escape", netCents: 3200, totalCents: 260000 },
  { id: "palawan", name: "Palawan Trip", netCents: -1500, totalCents: 90000 },
]

const meta = preview.meta({
  component: BalanceHero,
  args: {
    status: "owed",
    tripName: "Siargao Trip",
    totalLabel: "a total of",
    amountCents: 19167,
    settledPercent: 20,
    settledLabel: "20% settled",
    pickerLabel: "Pick a trip",
    trips: TRIPS,
    activeId: "siargao",
    onSelectTrip: fn(),
  },
  argTypes: {
    status: {
      control: "radio",
      options: ["owed", "owe"],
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
      <div className="w-full">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByText("You’re owed in")).toBeVisible()
    await expect(canvas.getAllByText("Siargao Trip").length).toBeGreaterThan(0)
    await expect(canvas.getByText("+₱191.67")).toBeVisible()
    await expect(canvas.getByText("20% settled")).toBeVisible()
    await expect(canvasElement.querySelector('[data-slot="trip-arc"]')).toBeTruthy()
    await userEvent.click(canvas.getByRole("button", { name: "Elyu Trip" }))
    await expect(args.onSelectTrip).toHaveBeenCalledWith("elyu")
    await userEvent.click(canvas.getByRole("button", { name: "Pick a trip" }))
    await expect(args.onSelectTrip).toHaveBeenCalledWith("siargao")
  },
})
