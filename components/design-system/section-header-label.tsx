"use client"

import { useState } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { SeeAllButton } from "@/components/ui/see-all-button"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { TallyButton } from "@/components/ui/tally-button"

function FilterAction({ onClick }: { onClick?: () => void }) {
  return (
    <TallyButton
      variant="ghost"
      icon={<DesignIcon name="filter" className="size-3.5" />}
      className="h-6 gap-1.5 px-0 text-base text-icon-dark-fill hover:text-icon-dark-fill/80"
      onClick={onClick}
    >
      Filter by
    </TallyButton>
  )
}

export function SectionHeaderLabelPanel() {
  const [last, setLast] = useState("none")

  return (
    <Section
      id="section-header-label"
      title="Section header label"
      description="label · See all · swap"
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              label="Quick Actions"
              action={
                <SeeAllButton onClick={() => setLast("see all")} />
              }
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">last: {last}</p>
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
      <StateRow label="filter" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel label="Expenses (3)" action={<FilterAction />} />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="swapped" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="SectionHeaderLabel" className="w-full">
            <SectionHeaderLabel
              swap
              label="Expenses (3)"
              action={<FilterAction />}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
