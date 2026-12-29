import {
  expenseEditApprovedActivity,
  expenseEditProposedActivity,
  expenseEditedActivity,
  expenseEditRejectedActivity,
} from "@/lib/activity"
import { splitFieldsOf, totalOf, type DraftExpense } from "@/lib/calc"
import {
  canEditExpense,
  canReviewExpenseEdit,
  isTreasurer,
  logActivity,
  memberName,
  type Expense,
  type ExpenseEditRejection,
  type Trip,
} from "@/lib/types"

export function visibleEditRejection(
  expense: Pick<Expense, "rejectedEdit">,
  viewerId: string
): ExpenseEditRejection | null {
  const row = expense.rejectedEdit
  if (!row || row.editedBy !== viewerId || row.dismissedAt) return null
  return row
}

export function dismissEditRejectionOnTrip(
  trip: Trip,
  as: string,
  expenseId: string,
  ts: number
):
  | { ok: true; trip: Trip; expense: Expense }
  | { ok: false; reason: "missing" | "forbidden" } {
  const existing = trip.expenses.find((expense) => expense.id === expenseId)
  if (!existing?.rejectedEdit) return { ok: false, reason: "missing" }
  if (existing.rejectedEdit.editedBy !== as) return { ok: false, reason: "forbidden" }
  if (existing.rejectedEdit.dismissedAt) return { ok: true, trip, expense: existing }
  const expenses = trip.expenses.map((expense) =>
    expense.id === expenseId && expense.rejectedEdit
      ? { ...expense, rejectedEdit: { ...expense.rejectedEdit, dismissedAt: ts } }
      : expense
  )
  return { ok: true, trip: { ...trip, expenses }, expense: expenses.find((row) => row.id === expenseId)! }
}

export function withExpenseAudit(
  expense: Expense,
  ts: number,
  by: string,
  auditNote: string,
  historyNote?: string
) {
  const note = (historyNote || auditNote).slice(0, 140)
  return {
    auditNote: auditNote.slice(0, 140),
    edits: [...(expense.edits || []), { ts, by, note }].slice(-50),
  }
}

export function applyPendingEdit(expense: Expense): Expense {
  const proposal = expense.pendingEdit
  if (!proposal) return { ...expense, pendingEdit: null }
  return {
    ...expense,
    title: proposal.title,
    amount: proposal.amount,
    sc: proposal.sc,
    payer: proposal.payer,
    method: proposal.method,
    ex: proposal.ex.slice(),
    items: proposal.items.map((item) => ({
      name: item.name,
      price: item.price,
      eaters: item.eaters.slice(),
    })),
    pendingEdit: null,
    rejectionReason: undefined,
    rejectedEdit: null,
    ...splitFieldsOf(proposal),
  }
}

export function expenseEditAppliesDirectly(
  trip: Pick<Trip, "open" | "treasurer">,
  as: string,
  existing: Pick<Expense, "addedBy">
) {
  if (as === trip.treasurer) return true
  return trip.open && as === existing.addedBy
}

export type ExpenseEditKind = "direct" | "proposal" | "resubmit"

export type ExpenseEditResult =
  | { ok: true; trip: Trip; kind: ExpenseEditKind; expense: Expense }
  | { ok: false; reason: "missing" | "forbidden" | "conflict" }

export function applyExpenseEditToTrip(
  trip: Trip,
  as: string,
  expenseId: string,
  next: DraftExpense,
  ts: number,
  note?: string
): ExpenseEditResult {
  const existing = trip.expenses.find((expense) => expense.id === expenseId)
  if (!existing) return { ok: false, reason: "missing" }
  if (existing.status === "approved" && existing.pendingEdit)
    return { ok: false, reason: "conflict" }
  if (!canEditExpense({ as }, trip, existing))
    return { ok: false, reason: "forbidden" }

  const editor = memberName(trip, as)
  const oldAmount = totalOf(existing)
  const newAmount = totalOf(next)
  const liveDirect = expenseEditAppliesDirectly(trip, as, existing)
  const kind: ExpenseEditKind = liveDirect
    ? "direct"
    : existing.status === "approved"
      ? "proposal"
      : "resubmit"

  const updated = trip.expenses.map((expense) => {
    if (expense.id !== expenseId) return expense
    if (liveDirect) {
      const auditNote = `Edited by ${editor}`
      return {
        ...expense,
        ...next,
        ...splitFieldsOf(next),
        status: "approved" as const,
        pendingEdit: null,
        rejectionReason: undefined,
        rejectedEdit: null,
        ts,
        ...withExpenseAudit(expense, ts, as, auditNote, note),
      }
    }
    if (expense.status === "approved") {
      const auditNote = `Edit proposed by ${editor}`
      return {
        ...expense,
        pendingEdit: {
          ...next,
          ...splitFieldsOf(next),
          editedBy: as,
          ts,
        },
        rejectedEdit: null,
        ...withExpenseAudit(expense, ts, as, auditNote, note),
      }
    }
    const auditNote = `Resubmitted by ${editor}`
    return {
      ...expense,
      ...next,
      ...splitFieldsOf(next),
      status: "pending" as const,
      pendingEdit: null,
      rejectionReason: undefined,
      rejectedEdit: null,
      ts,
      ...withExpenseAudit(expense, ts, as, auditNote, note),
    }
  })

  const expense = updated.find((row) => row.id === expenseId)!
  const activity =
    kind === "proposal"
      ? expenseEditProposedActivity(
          existing,
          editor,
          as,
          oldAmount,
          newAmount,
          ts
        )
      : expenseEditedActivity(existing, editor, as, oldAmount, newAmount, ts)

  return {
    ok: true,
    kind,
    expense,
    trip: logActivity({ ...trip, expenses: updated }, activity),
  }
}

export function approveExpenseEditOnTrip(
  trip: Trip,
  as: string,
  expenseId: string,
  ts: number
):
  | { ok: true; trip: Trip; expense: Expense }
  | { ok: false; reason: "missing" | "forbidden" } {
  const existing = trip.expenses.find((expense) => expense.id === expenseId)
  if (!existing?.pendingEdit) return { ok: false, reason: "missing" }
  if (!canReviewExpenseEdit({ as }, trip, existing))
    return { ok: false, reason: "forbidden" }

  const proposer = memberName(trip, existing.pendingEdit.editedBy)
  const approver = memberName(trip, as)
  const treasurer = isTreasurer({ as }, trip)
  const role = treasurer ? "treasurer" : "creator"
  const auditNote = `Edit by ${proposer} approved by ${approver} (${role})`
  const expenses = trip.expenses.map((expense) => {
    if (expense.id !== expenseId || !expense.pendingEdit) return expense
    return {
      ...applyPendingEdit(expense),
      status: "approved" as const,
      ...withExpenseAudit(expense, ts, as, auditNote),
    }
  })
  const expense = expenses.find((row) => row.id === expenseId)!
  return {
    ok: true,
    expense,
    trip: logActivity(
      { ...trip, expenses },
      expenseEditApprovedActivity(
        existing,
        proposer,
        approver,
        as,
        treasurer,
        ts
      )
    ),
  }
}

export function rejectExpenseEditOnTrip(
  trip: Trip,
  as: string,
  expenseId: string,
  ts: number
):
  | { ok: true; trip: Trip; expense: Expense }
  | { ok: false; reason: "missing" | "forbidden" } {
  const existing = trip.expenses.find((expense) => expense.id === expenseId)
  if (!existing?.pendingEdit) return { ok: false, reason: "missing" }
  if (!canReviewExpenseEdit({ as }, trip, existing))
    return { ok: false, reason: "forbidden" }

  const proposer = memberName(trip, existing.pendingEdit.editedBy)
  const reviewer = memberName(trip, as)
  const treasurer = isTreasurer({ as }, trip)
  const role: "treasurer" | "creator" = treasurer ? "treasurer" : "creator"
  const expenses = trip.expenses.map((expense) => {
    if (expense.id !== expenseId || !expense.pendingEdit) return expense
    return {
      ...expense,
      pendingEdit: null,
      rejectedEdit: {
        editedBy: existing.pendingEdit!.editedBy,
        rejectedBy: as,
        reviewerRole: role,
        ts,
      },
      ...withExpenseAudit(
        expense,
        ts,
        as,
        `Edit by ${proposer} rejected by ${reviewer} (${role}) — kept original approved bill`
      ),
    }
  })
  const expense = expenses.find((row) => row.id === expenseId)!
  return {
    ok: true,
    expense,
    trip: logActivity(
      { ...trip, expenses },
      expenseEditRejectedActivity(
        existing,
        proposer,
        reviewer,
        as,
        treasurer,
        ts
      )
    ),
  }
}
