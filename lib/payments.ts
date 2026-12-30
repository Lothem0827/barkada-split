import { daysOwed, peso, transfers } from "@/lib/calc"
import { omitPayment } from "@/lib/merge-trip"
import { fakeNewsReminder } from "@/lib/reminders"
import {
  memberName,
  resolvePairNudges,
  uid,
  type Lang,
  type Nudge,
  type Payment,
  type Persona,
  type Trip,
} from "@/lib/types"

export function canCancelSent(as: string, trip: Trip, payment: Payment) {
  return (
    payment.status === "sent" &&
    (as === payment.from || as === payment.to || as === trip.treasurer)
  )
}

export function pendingPaymentsFor(trip: Pick<Trip, "payments">, from: string, to: string) {
  return trip.payments.filter(
    (payment) => payment.status === "sent" && payment.from === from && payment.to === to
  )
}

export function pendingAmountFor(trip: Pick<Trip, "payments">, from: string, to: string) {
  return pendingPaymentsFor(trip, from, to).reduce((sum, payment) => sum + payment.amount, 0)
}

export function canRevertConfirmed(as: string, trip: Trip, payment: Payment) {
  if (payment.status !== "confirmed" || !(as === payment.to || as === trip.treasurer)) return false
  return pendingPaymentsFor(trip, payment.from, payment.to).every((item) => item.id === payment.id)
}

export function canUndoPayment(as: string, trip: Trip, payment: Payment) {
  return canCancelSent(as, trip, payment) || canRevertConfirmed(as, trip, payment)
}

export function canConfirmPayment(as: string, trip: Trip, payment: Payment) {
  return payment.status === "sent" && (as === payment.to || as === trip.treasurer)
}

export type HatianViewerRole = "debtor" | "creditor" | "treasurer_overseeing" | "uninvolved"

export function hatianViewerRole(as: string, treasurerId: string, from: string, to: string): HatianViewerRole {
  if (as === from) return "debtor"
  if (as === to) return "creditor"
  if (as === treasurerId) return "treasurer_overseeing"
  return "uninvolved"
}

export function canCopyTransfer(as: string, treasurerId: string, from: string, to: string) {
  return hatianViewerRole(as, treasurerId, from, to) === "debtor"
}

export function canNudgeTransfer(as: string, treasurerId: string, from: string, to: string) {
  const role = hatianViewerRole(as, treasurerId, from, to)
  return role === "creditor" || role === "treasurer_overseeing"
}

export function canMarkTransferSent(as: string, treasurerId: string, from: string, to: string) {
  const role = hatianViewerRole(as, treasurerId, from, to)
  return role === "debtor" || role === "creditor" || role === "treasurer_overseeing"
}

export function canConfirmTransfer(as: string, treasurerId: string, from: string, to: string) {
  const role = hatianViewerRole(as, treasurerId, from, to)
  return role === "creditor" || role === "treasurer_overseeing"
}

export type InstallmentErrorCode =
  | "not_allowed"
  | "no_transfer"
  | "pending"
  | "invalid_amount"
  | "over_limit"

export type InstallmentResult =
  | { ok: true; trip: Trip; payment: Payment }
  | { ok: false; code: InstallmentErrorCode }

export function installmentAmountError(amount: number, remaining: number): "invalid_amount" | "over_limit" | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return "invalid_amount"
  if (amount > remaining) return "over_limit"
  return null
}

/** Record a full or partial payment as sent. Balances only move once it is confirmed. */
export function applyInstallmentSent(
  trip: Trip,
  from: string,
  to: string,
  amount: number,
  actorId: string,
  now: number
): InstallmentResult {
  if (!canMarkTransferSent(actorId, trip.treasurer, from, to)) {
    return { ok: false, code: "not_allowed" }
  }
  const row = transfers(trip).find((item) => item.from === from && item.to === to)
  if (!row) return { ok: false, code: "no_transfer" }
  if (pendingPaymentsFor(trip, from, to).length) return { ok: false, code: "pending" }
  const error = installmentAmountError(amount, row.amount)
  if (error) return { ok: false, code: error }
  const payment: Payment = {
    id: uid("p"),
    from,
    to,
    amount,
    status: "sent",
    ts: now,
    daysLate: daysOwed(trip, from, now),
  }
  const nudges = resolvePairNudges(trip.nudges, from, to, trip.treasurer)
  return {
    ok: true,
    payment,
    trip: {
      ...trip,
      payments: [...trip.payments, payment],
      ...(nudges ? { nudges } : {}),
    },
  }
}

export function cancelSentPayment(trip: Trip, id: string): Trip {
  return omitPayment(trip, id)
}

export function revertConfirmedPayment(trip: Trip, payment: Payment, now: number): Trip {
  return {
    ...trip,
    payments: trip.payments.map((item) =>
      item.id === payment.id ? { ...item, status: "sent" as const, ts: now } : item
    ),
  }
}

export function makeFakeNewsNudge(
  trip: Trip,
  payment: Payment,
  actorId: string,
  persona: Persona,
  lang: Lang,
  now: number
): Nudge {
  return {
    id: uid("n"),
    from: actorId,
    to: payment.from,
    amount: payment.amount,
    persona,
    message: fakeNewsReminder(persona, lang, {
      from: memberName(trip, payment.from),
      to: memberName(trip, actorId),
      amt: peso(payment.amount),
      trip: trip.name,
    }).slice(0, 800),
    ts: now,
    read: false,
    status: "unread",
  }
}

export function applyUndoPayment(
  trip: Trip,
  payment: Payment,
  actorId: string,
  now: number,
  fakeNews?: Nudge
): { ok: false } | { ok: true; trip: Trip; kind: "cancel" | "revert" } {
  if (canCancelSent(actorId, trip, payment)) {
    return { ok: true, trip: cancelSentPayment(trip, payment.id), kind: "cancel" }
  }
  if (canRevertConfirmed(actorId, trip, payment)) {
    const reverted = revertConfirmedPayment(trip, payment, now)
    return {
      ok: true,
      trip: fakeNews ? { ...reverted, nudges: [...(reverted.nudges || []), fakeNews] } : reverted,
      kind: "revert",
    }
  }
  return { ok: false }
}
