"use client"

import { useState } from "react"
import { ReceiptIcon } from "lucide-react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ActiveFilterChip, FilteredEmpty } from "@/components/ui/active-filter"

const OPTIONS = ["Approved", "Pending"] as const

export function ActiveFilterPanel() {
  const [active, setActive] = useState<string | null>("Approved")

  return (
    <Section
      id="active-filter"
      title="ActiveFilter"
      description="chip · filtered empty · tap to clear"
    >
      <InteractiveRow>
        {OPTIONS.map((option) => (
          <Sample key={option} name="ActiveFilterChip">
            <ActiveFilterChip
              label={option}
              clearLabel="Remove filter"
              onClear={() => setActive((current) => (current === option ? null : option))}
              className={active === option ? undefined : "opacity-40"}
            />
          </Sample>
        ))}
        <p className="text-2xs text-muted-foreground">active: {active ?? "none"}</p>
      </InteractiveRow>
      <StateRow label="FilteredEmpty">
        <Sample name="FilteredEmpty" className="w-full">
          <FilteredEmpty
            icon={<ReceiptIcon />}
            message="No pending expenses."
            showAllLabel="Show all"
            onShowAll={() => setActive(null)}
            className="w-full max-w-md"
          />
        </Sample>
      </StateRow>
    </Section>
  )
}
