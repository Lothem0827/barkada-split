"use client"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { TripArc, type TripArcItem } from "@/components/ui/trip-arc"

const TRIPS: TripArcItem[] = [
  { id: "elyu", name: "Elyu Trip", netCents: 4800, totalCents: 120000 },
  { id: "siargao", name: "Siargao Trip", netCents: 19167, totalCents: 480000 },
  { id: "baguio", name: "Baguio Trip", netCents: -2050, totalCents: 80000 },
  { id: "boracay", name: "Boracay Trip", netCents: 1200, totalCents: 150000 },
  { id: "cebu", name: "Cebu Trip", netCents: -800, totalCents: 60000 },
]

export function TripArcPanel() {
  return (
    <Section
      id="trip-arc"
      title="Trip arc"
      description="owed · owe · active green · active red"
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripArc" className="w-full">
            <TripArc trips={TRIPS} defaultActiveId="siargao" />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="owed active" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripArc" className="w-full">
            <TripArc trips={TRIPS} defaultActiveId="siargao" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owe active" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TripArc" className="w-full">
            <TripArc trips={TRIPS} defaultActiveId="baguio" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
