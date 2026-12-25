"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ExpenseRow } from "@/components/ui/expense-row"

const SETTLED = {
  title: "Burger",
  detail: "Carl paid • Even split",
  amount: "₱10.00",
  src: "/expenses/burger.jpg",
} as const

const PENDING = {
  title: "Beach Entrance",
  detail: "Carl paid • Even split",
  amount: "₱10.00",
  src: "/expenses/beach.jpg",
} as const

export function ExpenseRowPanel() {
  const [status, setStatus] = useState("pending")

  return (
    <Section
      id="expense-row"
      title="Expense row"
      description="settled · pending approve or reject"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseRow" className="w-full">
            <ExpenseRow
              {...PENDING}
              pending={status === "pending"}
              onApprove={() => setStatus("approved")}
              onReject={() => setStatus("rejected")}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">
            status: {status}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="settled">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseRow" className="w-full">
            <ExpenseRow {...SETTLED} />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="pending">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="ExpenseRow" className="w-full">
            <ExpenseRow
              {...PENDING}
              pending
              onApprove={() => undefined}
              onReject={() => undefined}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
