"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseItemsCard } from "@/components/ui/expense-items-card"
import { ExpenseSummaryRow } from "@/components/ui/expense-summary-row"

const DEMO = {
  title: "Beach Entrance",
  detail: "Carl paid • Even split",
  cents: 10_000,
} as const

export function ExpenseItemsCardPanel() {
  const [open, setOpen] = useState(false)

  return (
    <Section id="expense-items-card" title="Expense items card" description="swappable row">
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseItemsCard" className="w-full">
            <ExpenseItemsCard>
              <ExpenseSummaryRow
                {...DEMO}
                open={open}
                onDetailClick={() => setOpen((value) => !value)}
              />
              <ExpenseSummaryRow {...DEMO} src="/tally-mascot.png" />
              <ExpenseSummaryRow {...DEMO} />
              <ExpenseSummaryRow {...DEMO} />
            </ExpenseItemsCard>
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="logo">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseItemsCard" className="w-full">
            <ExpenseItemsCard>
              {Array.from({ length: 4 }, (_, index) => (
                <ExpenseSummaryRow key={index} {...DEMO} />
              ))}
            </ExpenseItemsCard>
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
