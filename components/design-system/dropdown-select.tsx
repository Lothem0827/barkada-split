"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { DropdownSelect } from "@/components/ui/dropdown-select"

const TONES = ["success", "destructive", "neutral"] as const

export function DropdownSelectPanel() {
  const [clicks, setClicks] = useState(0)

  return (
    <Section
      id="dropdown-select"
      title="Dropdown select"
      description="lg · md · icon · success · destructive · neutral"
    >
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="DropdownSelect">
            <DropdownSelect
              icon
              onClick={() => setClicks((count) => count + 1)}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">
            clicks: {clicks}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="lg">
        <Sample name="DropdownSelect">
          <DropdownSelect icon />
        </Sample>
        <Sample name="DropdownSelect">
          <DropdownSelect />
        </Sample>
      </StateRow>
      <StateRow label="md">
        <Sample name="DropdownSelect">
          <DropdownSelect
            size="md"
            label="Total approved expense"
            icon
          />
        </Sample>
        <Sample name="DropdownSelect">
          <DropdownSelect size="md" label="Total approved expense" />
        </Sample>
      </StateRow>
      <StateRow label="tones">
        {TONES.map((tone) => (
          <Sample key={tone} name="DropdownSelect">
            <DropdownSelect icon tone={tone} />
          </Sample>
        ))}
      </StateRow>
    </Section>
  )
}
