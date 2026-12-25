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
  { id: "elyu", name: "Elyu Trip", netCents: 4800 },
  { id: "siargao", name: "Siargao Trip", netCents: 19167 },
  { id: "baguio", name: "Baguio Trip", netCents: -2050 },
  { id: "boracay", name: "Boracay Trip", netCents: 1200 },
  { id: "cebu", name: "Cebu Trip", netCents: -800 },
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
