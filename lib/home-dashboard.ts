import { balances, transfers } from "@/lib/calc"
import { pendingQueueCount, type MascotMood } from "@/lib/companion-ai"
import {
  activeMembers,
  hatianKeyForNudge,
  memberName,
  nameKey,
  newestUnreadNudge,
  type Member,
  type Tab,
  type Trip,
} from "@/lib/types"

export type HomeIds = { authUid: string; profileName: string; as?: string }

export type AttentionItem = {
  kind: "nudge" | "confirm" | "review" | "seat" | "crown"
  tripId: string
  tripName: string
  tab?: Extract<Tab, "gastos" | "hatian">
  fromId?: string
  amount?: number
  count?: number
  expenseTitle?: string
  editOnly?: boolean
  /** Nudge id so Home can mark it seen without opening the trip. */
  nudgeId?: string
  /** Settle pair key (`from>to`) so Pay lands on the right card. */
  focusKey?: string
  /** Nudge details so Home can render the full banner. */
  toId?: string
  message?: string
  ts?: number
  /** Seat request or crown pass id for inline approve/reject actions. */
  requestId?: string
  requestName?: string
}

const ATTENTION_RANK: Record<AttentionItem["kind"], number> = {
  nudge: 0,
  crown: 1,
  seat: 2,
  confirm: 3,
  review: 4,
}

export function homeSeat(trip: Trip, ids: HomeIds): Member | null {
  const roster = activeMembers(trip)
  if (ids.authUid) {
    const claimed = roster.find((member) => member.claimedByUid === ids.authUid)
    if (claimed) return claimed
  }
  const nick = nameKey(ids.profileName)
  if (nick) {
    const named = roster.find((member) => nameKey(member.name) === nick)
    if (named) return named
  }
  if (ids.as) return roster.find((member) => member.id === ids.as) ?? null
  return null
}

export function pendingCountOf(trip: Trip) {
  return trip.expenses.filter((expense) => {
    if (expense.status === "pending" || expense.status === "rejected") return true
    return !!expense.pendingEdit
  }).length
}

export function isSettledTrip(trip: Trip) {
  return trip.expenses.length > 0 && transfers(trip).length === 0 && pendingCountOf(trip) === 0
}

export function isActiveTrip(trip: Trip) {
  return !isSettledTrip(trip)
}

export function homeTotals(lakads: Trip[], ids: HomeIds) {
  let totalOwedToMe = 0
  let totalIOwe = 0
  for (const trip of lakads) {
    const seat = homeSeat(trip, ids)
    if (!seat) continue
    const net = balances(trip)[seat.id] || 0
    if (net > 0) totalOwedToMe += net
    else if (net < 0) totalIOwe += -net
  }
  return { totalOwedToMe, totalIOwe, overallNet: totalOwedToMe - totalIOwe }
}

export function homeMood(totals: { totalOwedToMe: number; totalIOwe: number }): MascotMood {
  if (totals.totalIOwe > 0) return "tampo"
  if (totals.totalOwedToMe > 0) return "detective"
  return "fiesta"
}

export type OwedByTrip = {
  tripId: string
  tripName: string
  totalOwedToMe: number
  debtors: { fromId: string; toId: string; name: string; amount: number; focusKey: string }[]
}

export function owedByTrip(lakads: Trip[], ids: HomeIds): OwedByTrip[] {
  const groups: OwedByTrip[] = []
  for (const trip of lakads) {
    const seat = homeSeat(trip, ids)
    if (!seat) continue
    const rows = transfers(trip).filter((row) => row.to === seat.id && row.amount > 0)
    if (!rows.length) continue
    groups.push({
      tripId: trip.id,
      tripName: trip.name,
      totalOwedToMe: rows.reduce((sum, row) => sum + row.amount, 0),
      debtors: rows.map((row) => ({
        fromId: row.from,
        toId: row.to,
        name: memberName(trip, row.from),
        amount: row.amount,
        focusKey: row.from + ">" + row.to,
      })),
    })
  }
  return groups
}

export function homeAttention(lakads: Trip[], ids: HomeIds): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const trip of lakads) {
    const seat = homeSeat(trip, ids)
    if (!seat) continue
    const pass = trip.crownPass
    if (pass?.status === "pending" && pass.toMemberId === seat.id) {
      items.push({
        kind: "crown",
        tripId: trip.id,
        tripName: trip.name,
        tab: "gastos",
        fromId: pass.fromMemberId,
        requestId: pass.id,
        ts: pass.ts,
      })
    }
    if (seat.id === trip.treasurer) {
      const active = activeMembers(trip)
      for (const request of trip.seatRequests || []) {
        if (request.status !== "pending") continue
        if (active.some((member) => member.claimedByUid === request.requesterUid)) continue
        items.push({
          kind: "seat",
          tripId: trip.id,
          tripName: trip.name,
          tab: "gastos",
          requestId: request.id,
          requestName: request.name,
          ts: request.ts,
        })
      }
    }
    const nudge = newestUnreadNudge(trip.nudges, seat.id)
    if (nudge) {
      items.push({
        kind: "nudge",
        tripId: trip.id,
        tripName: trip.name,
        tab: "hatian",
        fromId: nudge.from,
        amount: nudge.amount,
        nudgeId: nudge.id,
        focusKey: hatianKeyForNudge(trip, nudge, transfers(trip)),
        toId: seat.id,
        message: nudge.message,
        ts: nudge.ts,
      })
    }
    for (const payment of trip.payments) {
      if (payment.status !== "sent" || payment.to !== seat.id) continue
      items.push({
        kind: "confirm",
        tripId: trip.id,
        tripName: trip.name,
        tab: "hatian",
        fromId: payment.from,
        amount: payment.amount,
        focusKey: payment.from + ">" + payment.to,
      })
    }
    const pendingNew =
      seat.id === trip.treasurer
        ? trip.expenses.filter((expense) => expense.status === "pending").length
        : 0
    const proposals = trip.expenses.filter((expense) => {
      if (expense.status !== "approved" || !expense.pendingEdit) return false
      return seat.id === trip.treasurer || expense.addedBy === seat.id
    })
    const count = seat.id === trip.treasurer ? pendingQueueCount(trip, seat.id) : proposals.length
    if (count > 0) {
      const onlyProposal = pendingNew === 0 && proposals.length === 1 ? proposals[0] : undefined
      items.push({
        kind: "review",
        tripId: trip.id,
        tripName: trip.name,
        tab: "gastos",
        count,
        fromId: onlyProposal?.pendingEdit?.editedBy,
        expenseTitle: onlyProposal?.title,
        editOnly: pendingNew === 0 && proposals.length > 0,
      })
    }
  }
  // A nudge is a person asking for money, so it leads the queue.
  return items.sort((a, b) => ATTENTION_RANK[a.kind] - ATTENTION_RANK[b.kind])
}
