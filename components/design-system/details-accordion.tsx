"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { DetailsAccordion } from "@/components/ui/details-accordion"

export function DetailsAccordionPanel() {
  const [open, setOpen] = useState(false)

  return (
    <Section
      id="details-accordion"
      title="DetailsAccordion"
      description="text + chevron circle sm · close / expand"
    >
      <InteractiveRow>
        <Sample name="DetailsAccordion">
          <DetailsAccordion
            text="Text"
            open={open}
            onClick={() => setOpen((v) => !v)}
          />
        </Sample>
      </InteractiveRow>
      <StateRow label="close">
        <Sample name="DetailsAccordion">
          <DetailsAccordion text="Text" open={false} />
        </Sample>
      </StateRow>
      <StateRow label="expand">
        <Sample name="DetailsAccordion">
          <DetailsAccordion text="Text" open />
        </Sample>
      </StateRow>
    </Section>
  )
}
