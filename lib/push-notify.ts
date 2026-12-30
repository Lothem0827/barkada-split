import { peso, totalOf, transfers } from "@/lib/calc"
import {
  activeMembers,
  hatianKeyForNudge,
  memberName,
  type Expense,
  type Trip,
} from "@/lib/types"

/** Notification groups a user can toggle per device. */
export type PushCategory = "nudge" | "payment" | "approval" | "trip" | "milestone"

export const PUSH_CATEGORIES: PushCategory[] = [
  "nudge",
  "payment",
  "approval",
  "trip",
  "milestone",
]

export type PushPrefs = Record<PushCategory, boolean>

export const DEFAULT_PUSH_PREFS: PushPrefs = {
  nudge: true,
  payment: true,
  approval: true,
  trip: true,
  milestone: true,
}

export function normalizePushPrefs(value: unknown): PushPrefs {
  const prefs = { ...DEFAULT_PUSH_PREFS }
  if (!value || typeof value !== "object") return prefs
  for (const key of PUSH_CATEGORIES) {
    const raw = (value as Record<string, unknown>)[key]
    if (typeof raw === "boolean") prefs[key] = raw
  }
  return prefs
}

export type PushEvent = {
  /** Stable id for logs and de-duping. */
  id: string
  category: PushCategory
  /** Notification tag: a newer notification with the same tag replaces the old one. */
  tag: string
  title: string
  body: string
  url: string
  /** Member ids that should receive the notification. */
  recipients: string[]
  /** Member id that performed the action; never notified about their own action. */
  actorId?: string
}

function tripLink(tripId: string, query: string) {
  return "/lakad/" + encodeURIComponent(tripId) + "?" + query
}

function expenseLink(tripId: string, expenseId: string) {
  return "/lakad/" + encodeURIComponent(tripId) + "/expense/" + encodeURIComponent(expenseId)
}

function uniqueIds(ids: string[]) {
  return Array.from(new Set(ids.filter(Boolean)))
}

function editApplied(expense: Expense, proposal: NonNullable<Expense["pendingEdit"]>) {
  return (
    expense.title === proposal.title &&
    expense.amount === proposal.amount &&
    expense.payer === proposal.payer &&
    expense.method === proposal.method
  )
}

/**
 * Diff two snapshots of a trip and return the notifications its members should
 * get. Pure and framework-free so it can be unit tested and reused by the
 * push sender. `prev === null` (trip created) deliberately produces nothing.
 */
export function buildTripPushEvents(prev: Trip | null, next: Trip): PushEvent[] {
  if (!prev || prev.id !== next.id) return []
  const events: PushEvent[] = []

  const push = (
    event: Omit<PushEvent, "recipients"> & { recipients: string[] }
  ) => {
    const recipients = uniqueIds(event.recipients).filter(
      (id) => id !== event.actorId && next.members.some((member) => member.id === id)
    )
    if (!recipients.length) return
    events.push({ ...event, recipients })
  }

  // ── Nudges ────────────────────────────────────────────────────────────────
  const prevNudges = new Set((prev.nudges || []).map((nudge) => nudge.id))
  for (const nudge of next.nudges || []) {
    if (prevNudges.has(nudge.id) || nudge.read) continue
    const key = hatianKeyForNudge(next, nudge, transfers(next))
    push({
      id: "nudge:" + nudge.id,
      category: "nudge",
      tag: "nudge-" + nudge.id,
      title: next.name + " · Tally nudge",
      body:
        memberName(next, nudge.from) +
        " nudged you for " +
        peso(nudge.amount),
      url: tripLink(next.id, "focus=" + encodeURIComponent(key)),
      recipients: [nudge.to],
      actorId: nudge.from,
    })
  }

  // ── Payments ──────────────────────────────────────────────────────────────
  const prevPayments = new Map(prev.payments.map((payment) => [payment.id, payment]))
  const nextPayments = new Map(next.payments.map((payment) => [payment.id, payment]))
  for (const payment of next.payments) {
    const before = prevPayments.get(payment.id)
    const pairKey = payment.from + ">" + payment.to
    const fromName = memberName(next, payment.from)
    const toName = memberName(next, payment.to)
    if (!before) {
      if (payment.status !== "sent") continue
      push({
        id: "payment-sent:" + payment.id,
        category: "payment",
        tag: "payment-" + payment.id,
        title: next.name + " · Payment to confirm",
        body: fromName + " marked " + peso(payment.amount) + " as sent — confirm?",
        url: tripLink(next.id, "focus=" + encodeURIComponent(pairKey)),
        recipients: [payment.to, next.treasurer],
        // When the treasurer is the debtor they are the only one who can mark it.
        actorId: payment.from === next.treasurer ? payment.from : undefined,
      })
      continue
    }
    if (before.status === "sent" && payment.status === "confirmed") {
      push({
        id: "payment-confirmed:" + payment.id,
        category: "payment",
        tag: "payment-" + payment.id,
        title: next.name + " · Payment confirmed",
        body: toName + " confirmed your " + peso(payment.amount) + " payment",
        url: tripLink(next.id, "focus=" + encodeURIComponent(pairKey)),
        recipients: [payment.from],
        actorId: payment.to,
      })
    } else if (before.status === "confirmed" && payment.status === "sent") {
      push({
        id: "payment-reverted:" + payment.id + ":" + payment.ts,
        category: "payment",
        tag: "payment-" + payment.id,
        title: next.name + " · Payment confirmation reverted",
        body:
          toName +
          " reverted the " +
          peso(payment.amount) +
          " confirmation — it is open again",
        url: tripLink(next.id, "focus=" + encodeURIComponent(pairKey)),
        recipients: [payment.from, next.treasurer],
        actorId: payment.to,
      })
    }
  }
  for (const before of prev.payments) {
    if (before.status !== "sent" || nextPayments.has(before.id)) continue
    push({
      id: "payment-cancelled:" + before.id,
      category: "payment",
      tag: "payment-" + before.id,
      title: next.name + " · Payment cancelled",
      body:
        memberName(next, before.from) +
        "'s " +
        peso(before.amount) +
        " payment was marked as not sent",
      url: tripLink(next.id, "focus=" + encodeURIComponent(before.from + ">" + before.to)),
      recipients: [before.to, next.treasurer],
    })
  }

  // ── Expenses & approvals ──────────────────────────────────────────────────
  const prevExpenses = new Map(prev.expenses.map((expense) => [expense.id, expense]))
  for (const expense of next.expenses) {
    const before = prevExpenses.get(expense.id)
    const amount = peso(totalOf(expense))
    if (!before) {
      if (expense.status === "pending" && expense.addedBy !== next.treasurer) {
        push({
          id: "approval-pending:" + expense.id,
          category: "approval",
          tag: "approval-" + expense.id,
          title: next.name + " · Approval needed",
          body:
            memberName(next, expense.addedBy) +
            " added “" +
            expense.title +
            "” (" +
            amount +
            ") — waiting for approval",
          url: tripLink(next.id, "tab=gastos"),
          recipients: [next.treasurer],
          actorId: expense.addedBy,
        })
      }
      continue
    }

    if (
      before.status === "pending" &&
      expense.status === "approved" &&
      expense.addedBy !== next.treasurer
    ) {
      push({
        id: "approval-approved:" + expense.id + ":" + expense.ts,
        category: "approval",
        tag: "approval-" + expense.id,
        title: next.name + " · Expense approved",
        body: "Your “" + expense.title + "” (" + amount + ") was approved",
        url: expenseLink(next.id, expense.id),
        recipients: [expense.addedBy],
      })
    } else if (
      before.status === "pending" &&
      expense.status === "rejected" &&
      expense.addedBy !== next.treasurer
    ) {
      push({
        id: "approval-rejected:" + expense.id + ":" + expense.ts,
        category: "approval",
        tag: "approval-" + expense.id,
        title: next.name + " · Expense returned",
        body:
          "Your “" +
          expense.title +
          "” was returned" +
          (expense.rejectionReason ? ": " + expense.rejectionReason : ""),
        url: expenseLink(next.id, expense.id),
        recipients: [expense.addedBy],
      })
    }

    const prevProposal = before.pendingEdit
    const nextProposal = expense.pendingEdit
    const proposed =
      nextProposal &&
      (!prevProposal ||
        prevProposal.ts !== nextProposal.ts ||
        prevProposal.editedBy !== nextProposal.editedBy)
    if (nextProposal && proposed) {
      push({
        id: "approval-edit-proposed:" + expense.id + ":" + nextProposal.ts,
        category: "approval",
        tag: "approval-" + expense.id,
        title: next.name + " · Edit needs review",
        body:
          memberName(next, nextProposal.editedBy) +
          " proposed an edit to “" +
          expense.title +
          "”",
        url: expenseLink(next.id, expense.id),
        recipients: [expense.addedBy, next.treasurer],
        actorId: nextProposal.editedBy,
      })
    }
    if (prevProposal && !nextProposal) {
      const approved = editApplied(expense, prevProposal)
      push({
        id: "approval-edit-done:" + expense.id + ":" + prevProposal.ts,
        category: "approval",
        tag: "approval-" + expense.id,
        title: next.name + (approved ? " · Edit approved" : " · Edit rejected"),
        body: approved
          ? "Your edit to “" + expense.title + "” was approved"
          : "Your edit to “" + expense.title + "” was rejected",
        url: expenseLink(next.id, expense.id),
        recipients: [prevProposal.editedBy],
      })
    }
  }

  // ── Trip & membership ─────────────────────────────────────────────────────
  const prevMembers = new Map(prev.members.map((member) => [member.id, member]))
  for (const member of next.members) {
    const before = prevMembers.get(member.id)
    if (before?.leftAt && !member.leftAt && member.claimedByUid) {
      push({
        id: "trip-restored:" + member.id + ":" + before.leftAt,
        category: "trip",
        tag: "trip-restore-" + member.id,
        title: next.name + " · Seat restored",
        body: "Your original seat is active again. Your trip history is back.",
        url: tripLink(next.id, "tab=gastos"),
        recipients: [member.id],
      })
      continue
    }
    if (!before || !member.claimedByUid || before.claimedByUid || member.leftAt) continue
    if (member.id === next.treasurer) continue
    push({
      id: "trip-joined:" + member.id,
      category: "trip",
      tag: "trip-join-" + member.id,
      title: next.name + " · New member",
      body: memberName(next, member.id) + " joined the trip",
      url: tripLink(next.id, "tab=barkada"),
      recipients: [next.treasurer],
      actorId: member.id,
    })
  }

  // ── Crown pass requests ───────────────────────────────────────────────────
  const prevPass = prev.crownPass
  const nextPass = next.crownPass
  if (
    nextPass?.status === "pending" &&
    (!prevPass || prevPass.id !== nextPass.id || prevPass.status !== "pending")
  ) {
    push({
      id: "trip-crown-requested:" + nextPass.id,
      category: "trip",
      tag: "trip-crown-" + next.id,
      title: next.name + " · Treasurer pass",
      body:
        memberName(next, nextPass.fromMemberId) +
        " wants to pass you the Treasurer role — accept or decline.",
      url: tripLink(next.id, "tab=barkada"),
      recipients: [nextPass.toMemberId],
      actorId: nextPass.fromMemberId,
    })
  } else if (
    prevPass &&
    nextPass &&
    prevPass.id === nextPass.id &&
    prevPass.status === "pending" &&
    nextPass.status !== "pending"
  ) {
    const fromName = memberName(next, nextPass.fromMemberId)
    const toName = memberName(next, nextPass.toMemberId)
    if (nextPass.status === "approved") {
      push({
        id: "trip-crown-approved:" + nextPass.id,
        category: "trip",
        tag: "trip-crown-" + next.id,
        title: next.name + " · Treasurer pass accepted",
        body: toName + " accepted the Treasurer pass — you're no longer treasurer.",
        url: tripLink(next.id, "tab=barkada"),
        recipients: [nextPass.fromMemberId],
        actorId: nextPass.toMemberId,
      })
    } else if (nextPass.status === "rejected") {
      push({
        id: "trip-crown-rejected:" + nextPass.id,
        category: "trip",
        tag: "trip-crown-" + next.id,
        title: next.name + " · Treasurer pass declined",
        body: toName + " declined the Treasurer pass — " + fromName + " remains treasurer.",
        url: tripLink(next.id, "tab=barkada"),
        recipients: [nextPass.fromMemberId],
        actorId: nextPass.toMemberId,
      })
    } else if (nextPass.status === "cancelled") {
      push({
        id: "trip-crown-cancelled:" + nextPass.id,
        category: "trip",
        tag: "trip-crown-" + next.id,
        title: next.name + " · Treasurer pass cancelled",
        body: fromName + " cancelled the Treasurer pass request.",
        url: tripLink(next.id, "tab=barkada"),
        recipients: [nextPass.toMemberId],
        actorId: nextPass.decidedBy || nextPass.fromMemberId,
      })
    }
  }

  if (prev.treasurer !== next.treasurer) {
    push({
      id: "trip-treasurer:" + next.treasurer + ":" + (prev.treasurer || ""),
      category: "trip",
      tag: "trip-treasurer-" + next.id,
      title: next.name + " · Treasurer",
      body: "You're now treasurer of " + next.name,
      url: tripLink(next.id, "tab=barkada"),
      recipients: [next.treasurer],
      actorId: prev.treasurer,
    })
  }

  // ── Milestones ────────────────────────────────────────────────────────────
  const hadOpenTransfers = transfers(prev).length > 0
  const nowSettled = transfers(next).length === 0
  const hasApprovedExpenses = next.expenses.some((expense) => expense.status === "approved")
  if (hadOpenTransfers && nowSettled && hasApprovedExpenses) {
    push({
      id: "milestone-settled:" + next.id,
      category: "milestone",
      tag: "trip-settled-" + next.id,
      title: next.name + " · All settled! 🎉",
      body: "Everyone's square in " + next.name + ". Nice one, barkada!",
      url: tripLink(next.id, "tab=hatian"),
      recipients: activeMembers(next).map((member) => member.id),
    })
  }

  return events
}
