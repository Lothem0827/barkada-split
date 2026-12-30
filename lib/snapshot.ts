import { isKeepablePhotoUrl } from "@/lib/image-utils"
import { joinCodeFromId, normalizeJoinCode } from "@/lib/join-code"
import { applyMemberAliasesToTrip, canonicalMemberAliases, MEMBER_ALIAS_CAP } from "@/lib/member-restore"
import {
  ACTIVITY_LOG_CAP,
  EXPENSE_PHOTO_CAP,
  NUDGE_COOLDOWN_MS,
  SULK_START_DEFAULT_DAYS,
  isActivityCategory,
  sanitizeNudgeCooldown,
  sanitizeSulkStartDays,
  isEmergencyAction,
  isNudgeStatus,
  PERSONA_IDS,
  uiLang,
  type ActivityLogItem,
  type CrownPass,
  type EmergencyLogEntry,
  type CustomKind,
  type Expense,
  type ExpenseEditProposal,
  type ExpenseEditRejection,
  type ExpensePhoto,
  type Item,
  type Lang,
  type Member,
  type Nudge,
  type PayerPart,
  type Payment,
  type PersonDiscount,
  type Persona,
  type RoundTo,
  type SeatRequest,
  type SplitFields,
  type SplitMethod,
  type TreatGift,
  type Trip,
} from "@/lib/types"

function b64e(text: string) {
  if (typeof btoa === "function") return btoa(text)
  return Buffer.from(text, "binary").toString("base64")
}

function b64d(text: string) {
  if (typeof atob === "function") return atob(text)
  return Buffer.from(text, "base64").toString("binary")
}

function stripHeavyPhotos(trip: Trip): Trip {
  const keep = (url?: string | null) => !!url && !url.startsWith("data:") && url.length <= 2000
  const next: Trip = {
    ...trip,
    expenses: trip.expenses.map((expense) => {
      const photos = (expense.photos || [])
        .filter((photo) => keep(photo.url))
        .map((photo) => {
          if (!photo.thumbUrl || keep(photo.thumbUrl)) return photo
          const rest = { ...photo }
          delete rest.thumbUrl
          return rest
        })
      const thumb = photos.find((photo) => photo.id === expense.photoThumbId) || photos[0]
      if (thumb) {
        return {
          ...expense,
          photos,
          photoThumbId: thumb.id,
          photoUrl: thumb.url,
          photoType: thumb.type,
        }
      }
      if (keep(expense.photoUrl)) return expense
      const rest = { ...expense }
      delete rest.photoUrl
      delete rest.photoType
      delete rest.photos
      delete rest.photoThumbId
      return rest
    }),
  }
  if (!keep(next.coverPhotoUrl)) delete next.coverPhotoUrl
  if (next.wrappedPhotos) {
    const wrapped = next.wrappedPhotos.filter((url) => keep(url))
    if (wrapped.length) next.wrappedPhotos = wrapped
    else delete next.wrappedPhotos
  }
  if (next.photoThumbs) {
    const thumbs: Record<string, string> = {}
    for (const [full, thumb] of Object.entries(next.photoThumbs)) {
      if (keep(full) && keep(thumb)) thumbs[full!] = thumb
    }
    if (Object.keys(thumbs).length) next.photoThumbs = thumbs
    else delete next.photoThumbs
  }
  return next
}

export function exportTrip(trip: Trip) {
  return b64e(encodeURIComponent(JSON.stringify(stripHeavyPhotos(trip))))
}

export function importTrip(code: string) {
  const tokens = String(code || "").replace(/\s+/g, "").match(/[A-Za-z0-9+/=]{16,}/g)
  if (!tokens) throw new Error("NO_CODE")
  const token = tokens.sort((a, b) => b.length - a.length)[0]
  let obj: unknown
  try {
    obj = JSON.parse(decodeURIComponent(b64d(token)))
  } catch {
    throw new Error("BAD_CODE")
  }
  return sanitizeTrip(obj)
}

export function importErrorMessage(error: unknown, lang: Lang) {
  const code = error instanceof Error ? error.message : ""
  const tl = uiLang(lang) === "tl"
  if (code === "NO_CODE") {
    return tl
      ? "Walang trip code na nakita. I-paste ang buong code."
      : "No trip code found. Paste the whole code."
  }
  if (code === "BAD_CODE") {
    return tl
      ? "Sira o putol ang code. Kopyahin ulit ang buong code."
      : "That code is broken or cut off. Copy the whole thing again."
  }
  const detail = code.startsWith("Invalid trip code: ") ? code.slice("Invalid trip code: ".length) : code
  return tl ? "Invalid trip code: " + detail : "Invalid trip code: " + detail
}

function bad(field: string): never {
  throw new Error("Invalid trip code: " + field + ".")
}

function str(value: unknown, max: number, field: string, optional = false) {
  if (value == null && optional) return ""
  if (typeof value !== "string") bad(field)
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max)
}

function int(value: unknown, field: string, fallback?: number) {
  if (value == null && fallback != null) return fallback
  if (!Number.isSafeInteger(value) || (value as number) < 0) bad(field)
  return value as number
}

function idOf(value: unknown, field: string) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(value)) bad(field)
  return value
}

function list(value: unknown, field: string, max: number) {
  if (!Array.isArray(value)) bad(field)
  if (value.length > max) bad("too many " + field)
  return value as unknown[]
}

function idList(value: unknown, max: number) {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  const seen = Object.create(null) as Record<string, 1>
  for (const row of value.slice(0, max)) {
    if (typeof row !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(row) || seen[row]) continue
    seen[row] = 1
    out.push(row)
  }
  return out
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return null
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max)
}

const METHODS: SplitMethod[] = ["even", "item", "exclude", "libre", "custom"]

function readSplit(row: Record<string, unknown>, has: (id: string) => boolean, strict: boolean): SplitFields {
  const version = row.splitVersion
  if (version == null) return {}
  if (version !== 2) {
    if (strict) bad("split version")
    return {}
  }
  const participants = idList(row.participants, 60).filter((id) => has(id))
  if (!participants.length) {
    if (strict) bad("participants")
    return {}
  }
  const out: SplitFields = { splitVersion: 2, participants }
  if (row.customKind === "amount" || row.customKind === "percent" || row.customKind === "share") {
    out.customKind = row.customKind as CustomKind
  }
  if (row.custom && typeof row.custom === "object" && !Array.isArray(row.custom)) {
    const custom: Record<string, number> = {}
    Object.entries(row.custom as Record<string, unknown>).forEach(([id, value]) => {
      if (has(id) && Number.isSafeInteger(value) && (value as number) >= 0) custom[id] = value as number
    })
    out.custom = custom
  }
  if (Array.isArray(row.payers)) {
    const payers: PayerPart[] = []
    row.payers.slice(0, 60).forEach((entry) => {
      if (!entry || typeof entry !== "object") return
      const part = entry as Record<string, unknown>
      if (typeof part.id !== "string" || !has(part.id)) return
      if (!Number.isSafeInteger(part.amount) || (part.amount as number) <= 0) return
      payers.push({ id: part.id, amount: part.amount as number })
    })
    if (payers.length) out.payers = payers
  }
  if (Array.isArray(row.treats)) {
    const treats: TreatGift[] = []
    row.treats.slice(0, 60).forEach((entry) => {
      if (!entry || typeof entry !== "object") return
      const treat = entry as Record<string, unknown>
      if (typeof treat.id !== "string" || !has(treat.id)) return
      const gift: TreatGift = { id: treat.id }
      if (Array.isArray(treat.sponsors)) gift.sponsors = idList(treat.sponsors, 60).filter((id) => has(id))
      if (Number.isSafeInteger(treat.amount) && (treat.amount as number) > 0) gift.amount = treat.amount as number
      treats.push(gift)
    })
    if (treats.length) out.treats = treats
  }
  if (Array.isArray(row.discounts)) {
    const discounts: PersonDiscount[] = []
    row.discounts.slice(0, 60).forEach((entry) => {
      if (!entry || typeof entry !== "object") return
      const discount = entry as Record<string, unknown>
      if (typeof discount.id !== "string" || !has(discount.id)) return
      if (!Number.isSafeInteger(discount.amount) || (discount.amount as number) <= 0) return
      discounts.push({ id: discount.id, amount: discount.amount as number })
    })
    if (discounts.length) out.discounts = discounts
  }
  return out
}

function readProposal(raw: unknown, has: (id: string) => boolean): ExpenseEditProposal | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const row = raw as Record<string, unknown>
  const methods = METHODS
  const title = cleanText(row.title, 80)
  if (!title) return null
  if (!Number.isSafeInteger(row.amount) || (row.amount as number) < 0 || (row.amount as number) > 1e11) return null
  if (!methods.includes(row.method as SplitMethod)) return null
  if (typeof row.payer !== "string" || !has(row.payer)) return null
  if (typeof row.editedBy !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(row.editedBy)) return null
  if (!Number.isSafeInteger(row.ts) || (row.ts as number) < 0) return null
  if (row.items != null && !Array.isArray(row.items)) return null
  if (Array.isArray(row.items) && row.items.length > 200) return null
  const items: Item[] = []
  for (const item of Array.isArray(row.items) ? row.items : []) {
    if (!item || typeof item !== "object") return null
    const it = item as Record<string, unknown>
    const name = cleanText(it.name, 60)
    if (name == null) return null
    if (!Number.isSafeInteger(it.price) || (it.price as number) < 0) return null
    items.push({
      name: name || "Item",
      price: it.price as number,
      eaters: Array.isArray(it.eaters)
        ? it.eaters.filter((id): id is string => typeof id === "string" && has(id))
        : [],
    })
  }
  return {
    title,
    amount: row.amount as number,
    sc: !!row.sc,
    payer: row.payer,
    method: row.method as SplitMethod,
    ex: Array.isArray(row.ex) ? row.ex.filter((id): id is string => typeof id === "string" && has(id)) : [],
    items,
    editedBy: row.editedBy,
    ts: row.ts as number,
    ...readSplit(row, has, false),
  }
}

function readRejection(raw: unknown, has: (id: string) => boolean): ExpenseEditRejection | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const row = raw as Record<string, unknown>
  if (typeof row.editedBy !== "string" || !has(row.editedBy)) return null
  if (typeof row.rejectedBy !== "string" || !has(row.rejectedBy)) return null
  if (row.reviewerRole !== "treasurer" && row.reviewerRole !== "creator") return null
  if (!Number.isSafeInteger(row.ts) || (row.ts as number) < 0) return null
  const out: ExpenseEditRejection = {
    editedBy: row.editedBy,
    rejectedBy: row.rejectedBy,
    reviewerRole: row.reviewerRole,
    ts: row.ts as number,
  }
  if (Number.isSafeInteger(row.dismissedAt) && (row.dismissedAt as number) >= 0) {
    out.dismissedAt = row.dismissedAt as number
  }
  return out
}

function readExpensePhotos(expense: Record<string, unknown>): ExpensePhoto[] {
  const photos: ExpensePhoto[] = []
  const seen = new Set<string>()
  const raw = Array.isArray(expense.photos) ? expense.photos : []
  raw.forEach((row, index) => {
    if (photos.length >= EXPENSE_PHOTO_CAP || !row || typeof row !== "object") return
    const item = row as Record<string, unknown>
    if (!isKeepablePhotoUrl(item.url)) return
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim().slice(0, 40)
        : "p" + String(index + 1)
    if (seen.has(id)) return
    seen.add(id)
    photos.push({
      id,
      url: item.url,
      ...(isKeepablePhotoUrl(item.thumbUrl) ? { thumbUrl: item.thumbUrl } : {}),
      type: item.type === "receipt" ? "receipt" : "memory",
    })
  })
  if (!photos.length && isKeepablePhotoUrl(expense.photoUrl)) {
    photos.push({
      id: "legacy",
      url: expense.photoUrl,
      type: expense.photoType === "receipt" ? "receipt" : "memory",
    })
  }
  return photos
}

export function sanitizeTrip(raw: unknown): Trip {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) bad("not a trip")
  const o = raw as Record<string, unknown>
  const seen = Object.create(null) as Record<string, 1>
  const has = (id: string) => seen[id] === 1
  const methods = METHODS

  const members: Member[] = list(o.members, "members", 60).map((row) => {
    if (!row || typeof row !== "object") bad("member")
    const member = row as Record<string, unknown>
    const id = idOf(member.id, "member id")
    if (has(id)) bad("duplicate member")
    seen[id] = 1
    const claimedByUid =
      typeof member.claimedByUid === "string" && member.claimedByUid
        ? member.claimedByUid.slice(0, 64)
        : null
    const joinedAt =
      typeof member.joinedAt === "number" && Number.isSafeInteger(member.joinedAt) && member.joinedAt > 0
        ? member.joinedAt
        : 0
    const leftAt =
      typeof member.leftAt === "number" && Number.isSafeInteger(member.leftAt) && member.leftAt > 0
        ? member.leftAt
        : 0
    return {
      id,
      name: str(member.name, 40, "member name") || "?",
      gcash: str(member.gcash, 30, "gcash", true),
      ...(claimedByUid ? { claimedByUid } : {}),
      ...(joinedAt ? { joinedAt } : {}),
      ...(leftAt ? { leftAt } : {}),
    }
  })
  if (!members.length) bad("no members")
  const treasurer = idOf(o.treasurer, "treasurer")
  if (!has(treasurer)) bad("treasurer is not a member")

  const deletedExpenseIds = idList(o.deletedExpenseIds, 2000)
  const deletedPaymentIds = idList(o.deletedPaymentIds, 2000)
  const goneExpense = Object.create(null) as Record<string, 1>
  deletedExpenseIds.forEach((id) => {
    goneExpense[id] = 1
  })
  const gonePayment = Object.create(null) as Record<string, 1>
  deletedPaymentIds.forEach((id) => {
    gonePayment[id] = 1
  })

  const expenses: Expense[] = list(o.expenses, "expenses", 1000).flatMap((row) => {
    if (!row || typeof row !== "object") bad("expense")
    const expense = row as Record<string, unknown>
    if (!methods.includes(expense.method as SplitMethod)) bad("split method")
    const payer = idOf(expense.payer, "payer")
    if (!has(payer)) bad("payer is not a member")
    const items: Item[] = (Array.isArray(expense.items) ? expense.items : []).slice(0, 200).map((item) => {
      if (!item || typeof item !== "object") bad("item")
      const it = item as Record<string, unknown>
      return {
        name: str(it.name, 60, "item name"),
        price: int(it.price, "item price"),
        eaters: (Array.isArray(it.eaters) ? it.eaters : []).filter(
          (id): id is string => typeof id === "string" && has(id)
        ),
      }
    })
    const out: Expense = {
      id: idOf(expense.id, "expense id"),
      title: str(expense.title, 80, "expense title"),
      amount: int(expense.amount, "amount"),
      sc: !!expense.sc,
      payer,
      method: expense.method as SplitMethod,
      ex: (Array.isArray(expense.ex) ? expense.ex : []).filter(
        (id): id is string => typeof id === "string" && has(id)
      ),
      items,
      addedBy: typeof expense.addedBy === "string" && has(expense.addedBy) ? expense.addedBy : treasurer,
      status: expense.status === "pending" ? "pending" : expense.status === "rejected" ? "rejected" : "approved",
      ts: int(expense.ts, "expense time"),
    }
    if (typeof expense.at === "number" && Number.isSafeInteger(expense.at) && expense.at > 0) out.at = expense.at
    if (out.amount > 1e11) bad("amount too large")
    if (out.status === "rejected" && typeof expense.rejectionReason === "string") {
      const reason = str(expense.rejectionReason, 80, "rejection reason", true).trim()
      if (reason) out.rejectionReason = reason
    }
    if (typeof expense.auditNote === "string") {
      const note = str(expense.auditNote, 160, "audit note", true).trim()
      if (note) out.auditNote = note
    }
    const proposal = readProposal(expense.pendingEdit, has)
    if (proposal) out.pendingEdit = proposal
    const rejectedEdit = readRejection(expense.rejectedEdit, has)
    if (rejectedEdit) out.rejectedEdit = rejectedEdit
    if (Array.isArray(expense.edits)) {
      out.edits = expense.edits.slice(0, 50).map((note) => {
        if (!note || typeof note !== "object") bad("edit note")
        const edit = note as Record<string, unknown>
        return {
          ts: int(edit.ts, "edit time"),
          by: str(edit.by, 40, "edit author"),
          note: str(edit.note, 140, "edit note", true),
        }
      })
    }
    const photos = readExpensePhotos(expense)
    if (photos.length) {
      const thumbId = typeof expense.photoThumbId === "string" ? expense.photoThumbId : ""
      const thumb = photos.find((photo) => photo.id === thumbId) || photos[0]
      out.photos = photos
      out.photoThumbId = thumb.id
      out.photoUrl = thumb.url
      out.photoType = thumb.type
    }
    Object.assign(out, readSplit(expense, has, true))
    if (out.splitVersion === 2 && out.method === "custom" && !out.customKind) bad("custom split")
    return goneExpense[out.id] ? [] : [out]
  })

  const payments: Payment[] = list(o.payments, "payments", 2000).flatMap((row) => {
    if (!row || typeof row !== "object") bad("payment")
    const payment = row as Record<string, unknown>
    const from = idOf(payment.from, "payment from")
    const to = idOf(payment.to, "payment to")
    if (!has(from) || !has(to) || from === to) bad("payment members")
    const out: Payment = {
      id: idOf(payment.id, "payment id"),
      from,
      to,
      amount: int(payment.amount, "payment amount"),
      status: payment.status === "confirmed" ? "confirmed" : "sent",
      ts: int(payment.ts, "payment time"),
      daysLate: int(payment.daysLate, "days late", 0),
    }
    return gonePayment[out.id] ? [] : [out]
  })

  const seenNudge = Object.create(null) as Record<string, 1>
  const rawNudges = Array.isArray(o.nudges) ? o.nudges : []
  if (rawNudges.length > 500) bad("too many nudges")
  const nudges: Nudge[] = rawNudges.flatMap((row) => {
    if (!row || typeof row !== "object") bad("nudge")
    const nudge = row as Record<string, unknown>
    const from = idOf(nudge.from, "nudge from")
    const to = idOf(nudge.to, "nudge to")
    if (!has(from) || !has(to) || from === to) bad("nudge members")
    const id = idOf(nudge.id, "nudge id")
    if (seenNudge[id]) bad("duplicate nudge")
    seenNudge[id] = 1
    const status = isNudgeStatus(nudge.status)
      ? nudge.status
      : nudge.read
        ? "read"
        : "unread"
    const persona: Persona = PERSONA_IDS.includes(nudge.persona as Persona) ? (nudge.persona as Persona) : "default"
    return [
      {
        id,
        from,
        to,
        amount: int(nudge.amount, "nudge amount"),
        persona,
        message: str(nudge.message, 800, "nudge message", true),
        ts: int(nudge.ts, "nudge time"),
        read: status !== "unread",
        status,
      },
    ]
  })

  const roundTo = ([0, 100, 500] as RoundTo[]).includes(o.roundTo as RoundTo) ? (o.roundTo as RoundTo) : 0
  const nudgeCooldownMs =
    o.nudgeCooldownMs === undefined ? NUDGE_COOLDOWN_MS : sanitizeNudgeCooldown(o.nudgeCooldownMs)
  const sulkStartDays =
    o.sulkStartDays === undefined ? SULK_START_DEFAULT_DAYS : sanitizeSulkStartDays(o.sulkStartDays)

  const seenLog = Object.create(null) as Record<string, 1>
  const rawLog = Array.isArray(o.emergencyLog) ? o.emergencyLog : []
  if (rawLog.length > 200) bad("too many emergency log entries")
  const emergencyLog: EmergencyLogEntry[] = rawLog.flatMap((row) => {
    if (!row || typeof row !== "object") return []
    const entry = row as Record<string, unknown>
    if (!isEmergencyAction(entry.action)) return []
    if (typeof entry.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(entry.id) || seenLog[entry.id]) return []
    if (!Number.isSafeInteger(entry.ts) || (entry.ts as number) < 0) return []
    const actorMemberId =
      typeof entry.actorMemberId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(entry.actorMemberId)
        ? entry.actorMemberId
        : treasurer
    const memberId =
      entry.action === "lock_reset" &&
      typeof entry.memberId === "string" &&
      /^[A-Za-z0-9_-]{1,40}$/.test(entry.memberId)
        ? entry.memberId
        : undefined
    const treasurerId =
      (entry.action === "crown_passed" || entry.action === "treasurer_takeover") &&
      typeof entry.treasurerId === "string" &&
      /^[A-Za-z0-9_-]{1,40}$/.test(entry.treasurerId)
        ? entry.treasurerId
        : undefined
    seenLog[entry.id] = 1
    return [
      {
        id: entry.id,
        action: entry.action,
        actorMemberId,
        actorName: str(entry.actorName, 40, "emergency actor", true) || "?",
        details: str(entry.details, 280, "emergency details", true),
        ts: entry.ts as number,
        ...(entry.ack === true ? { ack: true as const } : {}),
        ...(memberId ? { memberId } : {}),
        ...(treasurerId ? { treasurerId } : {}),
      },
    ]
  })

  const seenAct = Object.create(null) as Record<string, 1>
  const rawAct = Array.isArray(o.activityLog) ? o.activityLog : []
  if (rawAct.length > 200) bad("too many activity log entries")
  const activityLog: ActivityLogItem[] = rawAct
    .flatMap((row) => {
      if (!row || typeof row !== "object") return []
      const entry = row as Record<string, unknown>
      if (!isActivityCategory(entry.category)) return []
      if (typeof entry.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(entry.id) || seenAct[entry.id]) return []
      if (!Number.isSafeInteger(entry.ts) || (entry.ts as number) < 0) return []
      const message = cleanText(entry.message, 280)
      const icon = typeof entry.icon === "string" ? entry.icon.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 16) : ""
      if (!message || !icon) return []
      const actorId =
        typeof entry.actorId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(entry.actorId) ? entry.actorId : undefined
      const amount =
        entry.amount == null
          ? undefined
          : Number.isSafeInteger(entry.amount) && (entry.amount as number) >= 0
            ? (entry.amount as number)
            : undefined
      seenAct[entry.id] = 1
      return [
        {
          id: entry.id,
          category: entry.category,
          icon,
          ...(actorId ? { actorId } : {}),
          actorName: cleanText(entry.actorName, 40) || "?",
          message,
          ...(amount != null ? { amount } : {}),
          ts: entry.ts as number,
        },
      ]
    })
    .sort((a, b) => b.ts - a.ts)
    .slice(0, ACTIVITY_LOG_CAP)

  const seenSeatRequest = Object.create(null) as Record<string, 1>
  const rawSeatRequests = Array.isArray(o.seatRequests) ? o.seatRequests : []
  if (rawSeatRequests.length > 100) bad("too many seat requests")
  const seatRequests: SeatRequest[] = rawSeatRequests.flatMap((row) => {
    if (!row || typeof row !== "object") return []
    const request = row as Record<string, unknown>
    if (typeof request.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(request.id) || seenSeatRequest[request.id]) return []
    const status =
      request.status === "pending" || request.status === "approved" || request.status === "rejected"
        ? request.status
        : null
    const kind = request.kind === "join" ? "join" : "rejoin"
    const requesterUid =
      typeof request.requesterUid === "string" ? request.requesterUid.trim().slice(0, 64) : ""
    const removedMemberId =
      typeof request.removedMemberId === "string" && has(request.removedMemberId) ? request.removedMemberId : ""
    const memberId =
      typeof request.memberId === "string" && has(request.memberId) ? request.memberId : ""
    if (!status || !requesterUid) return []
    if (kind === "rejoin" && !removedMemberId) return []
    if (!Number.isSafeInteger(request.ts) || (request.ts as number) < 0) return []
    const resolvedAt =
      Number.isSafeInteger(request.resolvedAt) && (request.resolvedAt as number) >= 0
        ? (request.resolvedAt as number)
        : undefined
    const name = cleanText(request.name, 40) || "?"
    const gcash = typeof request.gcash === "string" ? request.gcash.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 30) : ""
    seenSeatRequest[request.id] = 1
    return [
      {
        id: request.id,
        kind,
        status,
        requesterUid,
        ...(removedMemberId ? { removedMemberId } : {}),
        ...(memberId ? { memberId } : {}),
        name,
        gcash,
        ts: request.ts as number,
        ...(resolvedAt !== undefined ? { resolvedAt } : {}),
      },
    ]
  })

  let crownPass: CrownPass | undefined
  if (o.crownPass && typeof o.crownPass === "object" && !Array.isArray(o.crownPass)) {
    const raw = o.crownPass as Record<string, unknown>
    const status =
      raw.status === "pending" ||
      raw.status === "approved" ||
      raw.status === "rejected" ||
      raw.status === "cancelled"
        ? raw.status
        : null
    const fromMemberId = typeof raw.fromMemberId === "string" && has(raw.fromMemberId) ? raw.fromMemberId : ""
    const toMemberId = typeof raw.toMemberId === "string" && has(raw.toMemberId) ? raw.toMemberId : ""
    const passId = typeof raw.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(raw.id) ? raw.id : ""
    const ts = Number.isSafeInteger(raw.ts) && (raw.ts as number) >= 0 ? (raw.ts as number) : -1
    if (status && fromMemberId && toMemberId && fromMemberId !== toMemberId && passId && ts >= 0) {
      const decidedAt =
        Number.isSafeInteger(raw.decidedAt) && (raw.decidedAt as number) >= 0
          ? (raw.decidedAt as number)
          : undefined
      const decidedBy =
        typeof raw.decidedBy === "string" && has(raw.decidedBy) ? raw.decidedBy : undefined
      crownPass = {
        id: passId,
        fromMemberId,
        toMemberId,
        ts,
        status,
        ...(decidedAt !== undefined ? { decidedAt } : {}),
        ...(decidedBy ? { decidedBy } : {}),
      }
    }
  }

  const rawAliases: Record<string, string> = {}
  if (o.mergedMemberIds && typeof o.mergedMemberIds === "object" && !Array.isArray(o.mergedMemberIds)) {
    for (const [from, to] of Object.entries(o.mergedMemberIds as Record<string, unknown>).slice(
      0,
      MEMBER_ALIAS_CAP * 2
    )) {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(from) || typeof to !== "string") continue
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(to) || from === to) continue
      rawAliases[from] = to
    }
  }
  const canonicalAliases = canonicalMemberAliases(rawAliases)
  const keptAliases: Record<string, string> = {}
  for (const [from, to] of Object.entries(canonicalAliases).slice(0, MEMBER_ALIAS_CAP)) {
    if (has(to)) keptAliases[from] = to
  }
  const mergedMemberIds = Object.keys(keptAliases).length ? keptAliases : undefined

  const id = idOf(o.id, "trip id")
  const name = str(o.name, 60, "trip name") || "Lakad"
  const rawCode = typeof o.joinCode === "string" ? normalizeJoinCode(o.joinCode) : ""
  const joinCode = /^[A-Z]{4}-\d{2}$/.test(rawCode) ? rawCode : joinCodeFromId(id, name)
  const wrappedPhotos = Array.isArray(o.wrappedPhotos) ? o.wrappedPhotos.filter(isKeepablePhotoUrl).slice(0, 4) : []
  const photoThumbs: Record<string, string> = {}
  if (o.photoThumbs && typeof o.photoThumbs === "object" && !Array.isArray(o.photoThumbs)) {
    Object.entries(o.photoThumbs as Record<string, unknown>)
      .slice(0, 200)
      .forEach(([full, thumb]) => {
        if (full.startsWith("https://") && isKeepablePhotoUrl(full) && isKeepablePhotoUrl(thumb)) {
          photoThumbs[full] = thumb
        }
      })
  }

  const trip: Trip = {
    id,
    joinCode,
    name,
    treasurer,
    gcash: str(o.gcash, 30, "trip gcash", true),
    open: !!o.open,
    ...(o.requireJoinApproval === true ? { requireJoinApproval: true } : {}),
    roundTo,
    ...(nudgeCooldownMs !== NUDGE_COOLDOWN_MS ? { nudgeCooldownMs } : {}),
    ...(sulkStartDays !== SULK_START_DEFAULT_DAYS ? { sulkStartDays } : {}),
    members,
    expenses,
    payments,
    ...(nudges.length ? { nudges } : {}),
    ...(seatRequests.length ? { seatRequests } : {}),
    ...(crownPass ? { crownPass } : {}),
    ...(mergedMemberIds ? { mergedMemberIds } : {}),
    ...(deletedExpenseIds.length ? { deletedExpenseIds } : {}),
    ...(deletedPaymentIds.length ? { deletedPaymentIds } : {}),
    ...(emergencyLog.length ? { emergencyLog } : {}),
    ...(activityLog.length ? { activityLog } : {}),
    ...(isKeepablePhotoUrl(o.coverPhotoUrl) ? { coverPhotoUrl: o.coverPhotoUrl } : {}),
    ...(wrappedPhotos.length ? { wrappedPhotos } : {}),
    ...(Object.keys(photoThumbs).length ? { photoThumbs } : {}),
  }
  return trip.mergedMemberIds ? applyMemberAliasesToTrip(trip, trip.mergedMemberIds) : trip
}

export async function shareOrCopy(url: string, title: string, text: string) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url })
      return "shared" as const
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "aborted" as const
    }
  }
  const ok = await copyText(text || url)
  return ok ? ("copied" as const) : ("manual" as const)
}

export async function copyText(text: string) {
  try {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.top = "0"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length)
    const ok = document.execCommand("copy")
    document.body.removeChild(area)
    if (ok) return true
  } catch {
    // Fall through to the clipboard API, then to a manual copy drawer.
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  return false
}
