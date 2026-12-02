"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseSummaryRow } from "@/components/ui/expense-summary-row"

const DEMO = {
  title: "Beach Entrance",
  detail: "Carl paid • Even split",
  cents: 10_000,
} as const

export function ExpenseSummaryRowPanel() {
  const [open, setOpen] = useState(false)

  return (
    <Section
      id="expense-summary-row"
      title="Expense summary row"
      description="logo · image"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseSummaryRow" className="w-full">
            <ExpenseSummaryRow
              {...DEMO}
              open={open}
              onDetailClick={() => setOpen((value) => !value)}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="logo">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseSummaryRow" className="w-full">
            <ExpenseSummaryRow {...DEMO} />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="image">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseSummaryRow" className="w-full">
            <ExpenseSummaryRow {...DEMO} src="/tally-mascot.png" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
