"use client"

import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseTicket } from "@/components/ui/expense-ticket"

const DEMO = {
  title: "Jollibee",
  cents: 30_000,
  fronted: [{ id: "mel", name: "Mel" }],
  timestamp: "Nov 3 • 10AM",
  method: "Even Split",
  shares: [
    { id: "mel", name: "Mel", cents: 8_800 },
    { id: "carl", name: "Carl", cents: 8_800 },
    { id: "pals", name: "Pals", cents: 8_800 },
  ],
  frontedLabel: "Fronted by:",
  timestampLabel: "Timestamp:",
  methodLabel: "Split method:",
  totalLabel: "Total Expense:",
} as const

export function ExpenseTicketPanel() {
  return (
    <Section
      id="expense-ticket"
      title="Expense ticket"
      description="photo stamp · no photo"
    >
      <StateRow label="photo" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface p-4">
          <Sample name="ExpenseTicket" className="w-full">
            <ExpenseTicket {...DEMO} src="/tally-mascot.png" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="no photo" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface p-4">
          <Sample name="ExpenseTicket" className="w-full">
            <ExpenseTicket {...DEMO} />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
