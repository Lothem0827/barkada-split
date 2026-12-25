import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { HomeHero } from "./home-hero"

const TRIPS = [
  { id: "elyu", name: "Elyu Trip", netCents: 4800 },
  { id: "siargao", name: "Siargao Trip", netCents: 19167 },
  { id: "baguio", name: "Baguio Trip", netCents: -2050 },
]

const meta = preview.meta({
  component: HomeHero,
  args: {
    status: "owed",
    label: "You’re owed in",
    totalLabel: "a total of",
    amountCents: 19167,
    settledPercent: 20,
    settledLabel: "20% settled",
    emptyTitle: "No Trips",
    emptyBody: "Start a trip to split bills, or join with a code.",
    pickerLabel: "Pick a trip",
    trips: TRIPS,
    activeId: "siargao",
    onSelectTrip: fn(),
  },
  argTypes: {
    status: {
      control: "radio",
      options: ["owed", "owe", "settled", "empty"],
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
      <div className="w-screen">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText("You’re owed in")).toBeVisible()
    await expect(canvas.getByText("+₱191.67")).toBeVisible()
    await expect(canvas.getByText("20% settled")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Baguio Trip" }))
    await expect(args.onSelectTrip).toHaveBeenCalledWith("baguio")
  },
})
