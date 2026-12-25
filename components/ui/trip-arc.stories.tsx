import { expect } from "storybook/test"

import preview from "../../.storybook/preview"
import { TripArc } from "./trip-arc"

const meta = preview.meta({
  component: TripArc,
  args: {
    defaultActiveId: "siargao",
    trips: [
      { id: "elyu", name: "Elyu Trip", netCents: 4800 },
      { id: "siargao", name: "Siargao Trip", netCents: 19167 },
      { id: "baguio", name: "Baguio Trip", netCents: -2050 },
      { id: "boracay", name: "Boracay Trip", netCents: 1200 },
      { id: "cebu", name: "Cebu Trip", netCents: -800 },
    ],
  },
  globals: {
    backgrounds: { value: "surface" },
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Siargao Trip")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Elyu Trip" }))
    await expect(canvas.getByText("Elyu Trip")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Baguio Trip" }))
    await expect(canvas.getByText("Baguio Trip")).toBeVisible()
  },
})
