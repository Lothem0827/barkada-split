"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import {
  ExpenseSummaryRow,
  type ExpenseSummaryChip,
} from "@/components/ui/expense-summary-row"

const DEMO = {
  title: "Beach Entrance",
  detail: "Carl paid • Itemized",
  cents: 10_000,
} as const

const ITEMS = [
  { id: "entrance", name: "Beach entrance", cents: 5_000 },
  { id: "cottage", name: "Cottage", cents: 3_500 },
  { id: "fee", name: "Environmental fee", cents: 1_500 },
]

const CHIPS: ExpenseSummaryChip[] = [
  { id: "treat", label: "Treat for Mel", variant: "success" },
  { id: "carl", label: "Carl • ₱25" },
  { id: "mel", label: "Mel • ₱25" },
  { id: "pals", label: "Pals • ₱25" },
]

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
              items={ITEMS}
              chips={CHIPS}
              onDetailClick={() => setOpen((value) => !value)}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="expanded">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseSummaryRow" className="w-full">
            <ExpenseSummaryRow {...DEMO} open items={ITEMS} chips={CHIPS} />
          </Sample>
        </PreviewFrame>
      </StateRow>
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
