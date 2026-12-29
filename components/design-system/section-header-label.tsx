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
import { SeeAllButton } from "@/components/ui/see-all-button"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"

export function SectionHeaderLabelPanel() {
  const [last, setLast] = useState("none")
  const [scope, setScope] = useState("All expenses")

  return (
    <Section
      id="section-header-label"
      title="Section header label"
      description="label · action · swap"
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              label="Quick Actions"
              action={<SeeAllButton onClick={() => setLast("see all")} />}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">last: {last}</p>
        </PreviewFrame>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              label="All expenses"
              action={
                <DropdownSelect
                  label={scope}
                  onClick={() =>
                    setScope((prev) =>
                      prev === "All expenses" ? "Pending" : "All expenses"
                    )
                  }
                />
              }
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">scope: {scope}</p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="default" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              label="Quick Actions"
              action={<SeeAllButton />}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="swapped" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              swap
              label="Expenses (3)"
              action={<SeeAllButton />}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
