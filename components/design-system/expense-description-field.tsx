"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseDescriptionField } from "@/components/ui/expense-description-field"

export function ExpenseDescriptionFieldPanel() {
  const [value, setValue] = useState("")

  return (
    <Section
      id="expense-description-field"
      title="Expense description field"
      description="input · empty · filled · save"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseDescriptionField" className="w-full">
            <ExpenseDescriptionField value={value} onChange={setValue} />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="filled">
        <ExpenseDescriptionField className="max-w-md" defaultValue="Jollibee" />
      </StateRow>
    </Section>
  )
}
