"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { SelectChip } from "@/components/ui/select-chip"

const OPTIONS = ["option 1", "option 2", "option 3"] as const

export function SelectChipPanel() {
  const [selected, setSelected] = useState<string[]>([])
  const [selectedNames, setSelectedNames] = useState<string[]>([])

  function toggle(option: string, set: typeof setSelected) {
    set((prev) =>
      prev.includes(option) ? prev.filter((v) => v !== option) : [...prev, option]
    )
  }

  return (
    <Section
      id="select-chip"
      title="SelectChip"
      description="default · name (avatar) · gray / green selected"
    >
      <InteractiveRow>
        {OPTIONS.map((option) => (
          <Sample key={option} name="SelectChip">
            <SelectChip
              text={option}
              size="lg"
              selected={selected.includes(option)}
              onClick={() => toggle(option, setSelected)}
            />
          </Sample>
        ))}
      </InteractiveRow>
      <InteractiveRow>
        {OPTIONS.map((option) => (
          <Sample key={option} name="SelectChip">
            <SelectChip
              variant="name"
              text={option}
              selected={selectedNames.includes(option)}
              onClick={() => toggle(option, setSelectedNames)}
            />
          </Sample>
        ))}
      </InteractiveRow>
      <StateRow label="default lg">
        <Sample name="SelectChip">
          <SelectChip text="Text" size="lg" />
        </Sample>
        <Sample name="SelectChip">
          <SelectChip text="Text" size="lg" selected />
        </Sample>
      </StateRow>
      <StateRow label="default md">
        <Sample name="SelectChip">
          <SelectChip text="Text" size="md" />
        </Sample>
        <Sample name="SelectChip">
          <SelectChip text="Text" size="md" selected />
        </Sample>
      </StateRow>
      <StateRow label="name">
        <Sample name="SelectChip">
          <SelectChip variant="name" text="Text" />
        </Sample>
        <Sample name="SelectChip">
          <SelectChip variant="name" text="Text" selected />
        </Sample>
      </StateRow>
    </Section>
  )
}
