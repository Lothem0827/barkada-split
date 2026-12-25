"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ChipIconButton } from "@/components/ui/chip-icon-button"

const VARIANTS = ["neutral", "ghost", "success", "destructive"] as const

export function ChipIconButtonPanel() {
  const [clicks, setClicks] = useState(0)

  return (
    <Section
      id="chip-icon-button"
      title="ChipIconButton"
      description="neutral (default) · ghost · success · destructive · 24px circle"
    >
      <InteractiveRow>
        <Sample name="ChipIconButton">
          <ChipIconButton
            icon="expandProfileMenu"
            onClick={() => setClicks((n) => n + 1)}
          />
        </Sample>
        <p className="text-sm text-muted-foreground">Clicks: {clicks}</p>
      </InteractiveRow>
      <StateRow label="variants">
        {VARIANTS.map((variant) => (
          <Sample key={variant} name="ChipIconButton">
            <ChipIconButton
              variant={variant}
              icon={
                variant === "success" || variant === "destructive"
                  ? "settlement"
                  : "expandProfileMenu"
              }
            />
          </Sample>
        ))}
      </StateRow>
      <StateRow label="disabled">
        <Sample name="ChipIconButton">
          <ChipIconButton icon="expandProfileMenu" disabled />
        </Sample>
      </StateRow>
    </Section>
  )
}
