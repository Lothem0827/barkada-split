import { canReviewExpenseEdit, type Expense, type Trip } from "@/lib/types"

export type IncomingNotice =
  | { kind: "expense"; expense: Expense }
  | { kind: "pendingEdit"; expense: Expense }

/** Diff remote expenses against the previous local trip. Skip cold-load when prev is missing. */
export function incomingExpenseNotices(prev: Trip | undefined, remote: Trip, as: string): IncomingNotice[] {
  if (!prev) return []
  const prevById = new Map(prev.expenses.map((expense) => [expense.id, expense]))
  const notices: IncomingNotice[] = []
  for (const expense of remote.expenses) {
    const previous = prevById.get(expense.id)
    if (!previous) {
      if (expense.addedBy === as) continue
      notices.push({ kind: "expense", expense })
      continue
    }
    const nextEdit = expense.pendingEdit
    if (!nextEdit) continue
    if (nextEdit.ts === previous.pendingEdit?.ts) continue
    if (nextEdit.editedBy === as) continue
    if (!canReviewExpenseEdit({ as }, remote, expense)) continue
    notices.push({ kind: "pendingEdit", expense })
  }
  return notices
}
