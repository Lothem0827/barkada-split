"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
} from "@/components/design-system/section"
import {
  TripTabNavigation,
  type TripTab,
} from "@/components/ui/trip-tab-navigation"

export function TripTabsPanel() {
  const [tab, setTab] = useState<TripTab>("expense")

  return (
    <Section
      id="trip-tabs"
      title="TripTabNavigation"
      description="clickable bottom dock · active pill × 4 tabs"
    >
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="TripTabNavigation">
            <TripTabNavigation value={tab} onValueChange={setTab} />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
    </Section>
  )
}
