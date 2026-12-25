"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { ExpenseSheet } from "@/components/barkada/expense-sheet"
import { useBarkada } from "@/lib/store"
import { editExpenseDraft, newExpenseDraft, type ExpenseDraft } from "@/lib/types"

export function ExpenseFormPage({
  tripId,
  expenseId,
}: {
  tripId: string
  expenseId?: string
}) {
  const router = useRouter()
  const { state, trip, openTrip } = useBarkada()
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)

  useEffect(() => {
    if (!state.onboarded) {
      router.replace("/onboarding")
      return
    }
    const found = state.lakads.find((item) => item.id === tripId)
    if (!found) {
      router.replace("/")
      return
    }
    if (state.activeId !== tripId) openTrip(tripId, "gastos")
  }, [tripId, state.onboarded, state.lakads, state.activeId, openTrip, router])

  useEffect(() => {
    if (!trip || trip.id !== tripId || draft) return
    if (!expenseId) {
      setDraft(newExpenseDraft(trip, state.as))
      return
    }
    const expense = trip.expenses.find((item) => item.id === expenseId)
    if (!expense) {
      router.replace("/lakad/" + tripId)
      return
    }
    setDraft(editExpenseDraft(trip, expense, state.as))
  }, [trip, tripId, expenseId, draft, state.as, router])

  if (!draft) return null

  return (
    <ExpenseSheet
      key={draft.id ?? "new"}
      open
      draft={draft}
      onDraftChange={setDraft}
      onOpenChange={(open) => {
        if (!open) router.push("/lakad/" + tripId)
      }}
    />
  )
}
