"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseField } from "@/components/ui/expense-field"

export function ExpenseFieldPanel() {
  const [open, setOpen] = useState(false)

  return (
    <Section id="expense-field" title="Expense field" description="description · payer · split">
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseField" className="w-full">
            <ExpenseField
              icon="expenses"
              label={open ? "Jollibee" : "Add description"}
              onClick={() => setOpen((value) => !value)}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="filled">
        <ExpenseField className="max-w-md" icon="friends" label="Who fronted?" value="Mel" />
      </StateRow>
    </Section>
  )
}
