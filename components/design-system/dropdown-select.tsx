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

export function DropdownSelectPanel() {
  const [scope, setScope] = useState("Across all trips")

  return (
    <Section
      id="dropdown-select"
      title="Dropdown select"
      description="default · large · icon left / right"
    >
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="DropdownSelect">
            <DropdownSelect
              label={scope}
              size="large"
              icon="expenses"
              onClick={() =>
                setScope((prev) =>
                  prev === "Across all trips" ? "Siargao Trip" : "Across all trips"
                )
              }
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="default">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="DropdownSelect">
            <DropdownSelect label="Total approved expense" />
          </Sample>
          <Sample name="DropdownSelect">
            <DropdownSelect label="Total approved expense" icon="expenses" />
          </Sample>
          <Sample name="DropdownSelect">
            <DropdownSelect
              label="Total approved expense"
              icon="expenses"
              iconPosition="right"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="large">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="DropdownSelect">
            <DropdownSelect size="large" label="Siargao Trip" />
          </Sample>
          <Sample name="DropdownSelect">
            <DropdownSelect size="large" label="Siargao Trip" icon="expenses" />
          </Sample>
          <Sample name="DropdownSelect">
            <DropdownSelect
              size="large"
              label="Siargao Trip"
              icon="expenses"
              iconPosition="right"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
