import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { TripArc } from "./trip-arc"

const meta = preview.meta({
  component: TripArc,
  args: {
    defaultActiveId: "siargao",
    trips: [
      { id: "elyu", name: "Elyu Trip", netCents: 4800, totalCents: 120000 },
      { id: "siargao", name: "Siargao Trip", netCents: 19167, totalCents: 480000 },
      { id: "baguio", name: "Baguio Trip", netCents: -2050, totalCents: 80000 },
      { id: "boracay", name: "Boracay Trip", netCents: 1200, totalCents: 150000 },
      { id: "cebu", name: "Cebu Trip", netCents: -800, totalCents: 60000 },
    ],
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByText("Siargao Trip").length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole("button", { name: "Elyu Trip" }))
    await expect(canvas.getAllByText("Elyu Trip").length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole("button", { name: "Baguio Trip" }))
    await expect(canvas.getAllByText("Baguio Trip").length).toBeGreaterThan(0)
  },
})
