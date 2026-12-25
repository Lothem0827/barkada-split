"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { SeeAllButton } from "@/components/ui/see-all-button"

export function SeeAllButtonPanel() {
  const [clicks, setClicks] = useState(0)

  return (
    <Section
      id="see-all-button"
      title="SeeAllButton"
      description="ghost sm · subtitle"
    >
      <InteractiveRow>
        <Sample name="SeeAllButton">
          <SeeAllButton onClick={() => setClicks((n) => n + 1)} />
        </Sample>
        <p className="text-sm text-muted-foreground">Clicks: {clicks}</p>
      </InteractiveRow>
      <StateRow label="default">
        <Sample name="SeeAllButton">
          <SeeAllButton />
        </Sample>
      </StateRow>
    </Section>
  )
}
