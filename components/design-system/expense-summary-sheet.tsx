"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
} from "@/components/design-system/section"
import { ExpenseSummarySheet } from "@/components/ui/expense-summary-sheet"

export function ExpenseSummarySheetPanel() {
  const [edited, setEdited] = useState(0)

  return (
    <Section id="expense-summary-sheet" title="Expense summary sheet" description="photo · split · edit">
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseSummarySheet" className="w-full">
            <ExpenseSummarySheet
              title="Jollibee"
              amountCents={30_000}
              photos={["/expenses/burger.jpg"]}
              payerName="Mel"
              methodLabel="Even Split"
              shares={[
                { id: "mel", name: "Mel", cents: 8_800 },
                { id: "carl", name: "Carl", cents: 8_800 },
              ]}
              onEdit={() => setEdited((count) => count + 1)}
            />
          </Sample>
        </PreviewFrame>
        <p className="text-sm text-muted-foreground">Edited {edited}</p>
      </InteractiveRow>
    </Section>
  )
}
