import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { TripCard } from "@/components/ui/trip-card"

export function TripCardPanel() {
  return (
    <Section
      id="trip-card"
      title="Trip card"
      description="trip-code-badge · muted"
    >
      <StateRow label="owed">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripCard" className="w-full">
            <TripCard
              title="Siargao Trip"
              joinCode="SIAG-26"
              settledPercent={20}
              balanceLabel="You owed"
              balanceCents={3050}
              totalLabel="Total expense"
              totalCents={14050}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owe">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripCard" className="w-full">
            <TripCard
              title="Siargao Trip"
              joinCode="SIAG-26"
              settledPercent={20}
              balanceLabel="You owed"
              balanceCents={-1000}
              totalLabel="Total expense"
              totalCents={14050}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
