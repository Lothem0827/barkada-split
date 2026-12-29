import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { TripCard } from "@/components/ui/trip-card"

const DEMO_MEMBERS = [
  { name: "Ana" },
  { name: "Ben" },
  { name: "Cara" },
  { name: "Dex" },
]

export function TripCardPanel() {
  return (
    <Section id="trip-card" title="Trip card" description="home trip summary">
      <StateRow label="default">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripCard" className="w-full">
            <TripCard
              title="Beach Trip"
              joinCode="SIAG-26"
              members={DEMO_MEMBERS}
              memberCountLabel="4 friends"
              badgeLabel="Settled"
              badgeVariant="success"
              totalLabel="Total exp"
              totalCents={10_000}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
