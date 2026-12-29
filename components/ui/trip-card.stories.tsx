import type { Meta, StoryObj } from "@storybook/nextjs-vite"

import { TripCard } from "@/components/ui/trip-card"

const meta = {
  title: "UI/TripCard",
  component: TripCard,
  args: {
    title: "Elyu 2026",
    joinCode: "ELYU-26",
    members: [
      { name: "Ana" },
      { name: "Bea" },
      { name: "Carlo" },
      { name: "Dino" },
      { name: "Eve" },
    ],
    memberCountLabel: "5 members",
    badgeLabel: "Settled",
    badgeVariant: "success",
    totalLabel: "Total",
    totalCents: 1234500,
  },
} satisfies Meta<typeof TripCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Open: Story = {
  args: {
    title: "Baguio Weekend",
    joinCode: "BAG-26",
    badgeLabel: "Open",
    badgeVariant: "warning",
    totalCents: 540000,
  },
}
