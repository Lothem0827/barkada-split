"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { AdmissionExpenseCard } from "@/components/ui/admission-expense-card"

const DEMO = {
  from: "Jam",
  to: "Carl",
  detail: "Nov 3 • Paid on time",
  cents: 10_000,
} as const

export function AdmissionExpenseCardPanel() {
  const [open, setOpen] = useState(false)

  return (
    <Section
      id="admission-expense-card"
      title="Admission expense card"
      description="wrapper · no-wrapper"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AdmissionExpenseCard" className="w-full">
            <AdmissionExpenseCard
              {...DEMO}
              open={open}
              onDetailClick={() => setOpen((v) => !v)}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="wrapper">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AdmissionExpenseCard" className="w-full">
            <AdmissionExpenseCard {...DEMO} variant="wrapper" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="no-wrapper">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AdmissionExpenseCard" className="w-full">
            <AdmissionExpenseCard {...DEMO} variant="no-wrapper" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
