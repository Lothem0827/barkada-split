import { titleCaseText } from "@/lib/member-names"
import {
  DAY,
  SPLIT_VERSION,
  memberOf,
  uiLang,
  type CustomKind,
  type EstDraft,
  type Expense,
  type ExpenseDraft,
  type Item,
  type Lang,
  type PayerPart,
  type PersonDiscount,
  type SplitFields,
  type TreatGift,
  type Trip,
} from "@/lib/types"

export {
  balances,
  canMemberLeaveTrip,
  daysOwed,
  distribute,
  explainMemberBalance,
  getTripDeleteStatus,
  lvl,
  memberCanRemove,
  payersOf,
  potOf,
  sharesOf,
  totalOf,
  transfers,
  splitFieldsOf,
  treatedIds,
  weightsOf,
  wrappedStats,
} from "@/lib/split-math"
import { sharesOf, totalOf } from "@/lib/split-math"
export type { BalanceLineItem, MemberMathBreakdown, TripDeleteStatus } from "@/lib/split-math"

export function peso(cents: number) {
  let value = Math.round(cents || 0)
  const neg = value < 0
  value = Math.abs(value)
  const whole = Math.floor(value / 100).toLocaleString("en-PH")
  return (neg ? "−" : "") + "₱" + whole + "." + String(value % 100).padStart(2, "0")
}

/** Split peso for display: whole bold, cents muted (Figma amount pattern). */
export function pesoParts(cents: number) {
  const value = Math.round(cents || 0)
  const neg = value < 0
  const abs = Math.abs(value)
  const leftover = abs % 100
  return {
    sign: neg ? "−" : "",
    whole: "₱" + Math.floor(abs / 100).toLocaleString("en-PH"),
    cents: leftover ? "." + String(leftover).padStart(2, "0") : "",
  }
}

export function plain(cents: number) {
  const value = Math.abs(Math.round(cents || 0))
  const leftover = value % 100
  return String(Math.floor(value / 100)) + (leftover ? "." + String(leftover).padStart(2, "0") : "")
}

export function parsePeso(raw: string) {
  const text = String(raw ?? "").replace(/[,₱\s]/g, "")
  if (!text || text === "." || !/^\d*(\.\d{0,2})?$/.test(text)) return NaN
  const parts = text.split(".")
  return Number(parts[0] || 0) * 100 + Number(((parts[1] || "") + "00").slice(0, 2))
}

function moneyFieldError(raw: string) {
  const text = String(raw ?? "").replace(/[,₱\s]/g, "")
  if (/\.\d{3,}/.test(text)) return "decimals"
  const amount = parsePeso(raw)
  if (!(amount > 0)) return "amount"
  return null
}

export function dayStr(days: number, lang: Lang = "en") {
  if (uiLang(lang) === "tl") return days === 1 ? "1 araw" : days + " araw"
  return days === 1 ? "1 day" : days + " days"
}

export function fmtDays(value: number, lang: Lang = "en") {
  const rounded = Math.round(value * 10) / 10
  return dayStr(rounded, lang)
}

export function fmtDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-PH", { month: "short", day: "numeric" })
}

export function fmtAgo(ts: number, now: number, lang: Lang = "en") {
  const days = Math.floor((now - ts) / DAY)
  const tl = uiLang(lang) === "tl"
  if (days <= 0) return tl ? "ngayon" : "today"
  if (days === 1) return tl ? "kahapon" : "yesterday"
  return dayStr(days, lang) + (tl ? " na ang nakalipas" : " ago")
}

export function fmtAgoFine(ts: number, now: number, lang: Lang = "en") {
  const delta = Math.max(0, now - ts)
  const tl = uiLang(lang) === "tl"
  const mins = Math.floor(delta / 60_000)
  if (mins < 1) return tl ? "kaka-send lang" : "just now"
  if (mins < 60) return tl ? mins + "m na ang nakalipas" : mins + "m ago"
  const hours = Math.floor(mins / 60)
  if (hours < 24) return tl ? hours + "h na ang nakalipas" : hours + "h ago"
  return fmtAgo(ts, now, lang)
}

export function estCalc(draft: EstDraft) {
  let total = 0
  draft.rows.forEach((row) => {
    const price = parsePeso(row.price)
    if (price > 0) total += price
  })
  const people = parseInt(draft.people, 10)
  const buf = Math.round((total * draft.buffer) / 100)
  const gross = total + buf
  let per = 0
  if (people > 0 && gross > 0) {
    const step = people * draft.round
    let q = Math.floor(gross / step)
    if (q * step < gross) q += 1
    per = q * draft.round
  }
  const n = people > 0 ? people : 0
  return { total, buf, gross, n, per, collect: per * n, extra: per * n - gross }
}

export type DraftExpense = {
  title: string
  amount: number
  sc: boolean
  payer: string
  method: Expense["method"]
  ex: string[]
  items: Item[]
} & SplitFields

export function parsePercent(raw: string) {
  const text = String(raw ?? "").replace(/[%\s]/g, "")
  if (!text || text === "." || !/^\d*(\.\d{0,2})?$/.test(text)) return NaN
  const parts = text.split(".")
  return Number(parts[0] || 0) * 100 + Number(((parts[1] || "") + "00").slice(0, 2))
}

function orderedIds(trip: Trip, ids: string[]) {
  const want = new Set(ids)
  return trip.members.map((member) => member.id).filter((id) => want.has(id))
}

function treatCycle(treats: TreatGift[]) {
  const cover = new Map<string, string[]>()
  treats.forEach((treat) => {
    cover.set(treat.id, treat.sponsors || [])
  })
  const seen = new Set<string>()
  const stack = new Set<string>()
  function walk(id: string): boolean {
    if (stack.has(id)) return true
    if (seen.has(id)) return false
    seen.add(id)
    stack.add(id)
    for (const sponsor of cover.get(id) || []) {
      if (cover.has(sponsor) && walk(sponsor)) return true
    }
    stack.delete(id)
    return false
  }
  return treats.some((treat) => walk(treat.id))
}

export function draftToExpense(trip: Trip, draft: ExpenseDraft, existing?: Expense | null): { e: DraftExpense; errs: string[] } {
  if (draft.keepLegacy && existing && existing.splitVersion !== 2) {
    const amount = existing.method === "item" ? existing.items.reduce((sum, item) => sum + item.price, 0) : parsePeso(draft.amount)
    const amountErr = existing.method === "item" ? null : moneyFieldError(draft.amount)
    const errs: string[] = []
    if (!draft.title.trim()) errs.push("title")
    if (amountErr) errs.push(amountErr === "decimals" ? "decimals" : "amount")
    if (!trip.members.some((member) => member.id === draft.payer)) errs.push("payer")
    return {
      e: {
        title: titleCaseText(draft.title).slice(0, 80),
        amount: existing.method === "item" ? existing.amount : amount > 0 ? amount : 0,
        sc: !!draft.sc,
        payer: draft.payer,
        method: existing.method,
        ex: existing.ex.slice(),
        items: existing.items.map((item) => ({ name: item.name, price: item.price, eaters: item.eaters.slice() })),
      },
      errs,
    }
  }

  const errs: string[] = []
  const items: Item[] = []
  const roster = trip.members.map((member) => member.id)
  const participants = orderedIds(trip, draft.participants.filter((id) => roster.includes(id)))
  let amount = 0
  if (!draft.title.trim()) errs.push("title")
  if (!participants.length) errs.push("participants")
  if (draft.method === "item") {
    if (!draft.items.length) errs.push("items")
    draft.items.forEach((item, index) => {
      const priceErr = moneyFieldError(item.price)
      const price = parsePeso(item.price)
      if (priceErr) errs.push(priceErr === "decimals" ? "item-decimals-" + index : "item-price-" + index)
      const eaters = item.eaters.filter((id) => participants.includes(id))
      if (!eaters.length) errs.push("item-eaters-" + index)
      items.push({
        name: item.name.trim().slice(0, 60) || "Item " + (index + 1),
        price: price > 0 ? price : 0,
        eaters,
      })
    })
    amount = items.reduce((sum, item) => sum + item.price, 0)
  } else {
    amount = parsePeso(draft.amount)
    const amountErr = moneyFieldError(draft.amount)
    if (amountErr) errs.push(amountErr === "decimals" ? "decimals" : "amount")
  }

  const method = draft.method === "item" || draft.method === "custom" ? draft.method : "even"
  const custom: Record<string, number> = {}
  if (method === "custom") {
    let sum = 0
    participants.forEach((id) => {
      const raw = draft.custom[id] ?? ""
      if (draft.customKind === "amount") {
        if (!raw.trim()) return
        const value = parsePeso(raw)
        if (!Number.isFinite(value) || value < 0) errs.push("custom")
        else {
          custom[id] = value
          sum += value
        }
      } else if (draft.customKind === "percent") {
        const value = parsePercent(raw)
        if (!Number.isFinite(value) || value < 0) errs.push("custom")
        else {
          custom[id] = value
          sum += value
        }
      } else {
        const value = Number(raw)
        if (!Number.isInteger(value) || value <= 0) errs.push("custom")
        else {
          custom[id] = value
          sum += value
        }
      }
    })
    if (draft.customKind === "amount" && sum !== amount) errs.push("custom-sum")
    if (draft.customKind === "percent" && sum !== 10000) errs.push("custom-percent")
    if (draft.customKind === "share" && !(sum > 0)) errs.push("custom")
  }

  const discounts: PersonDiscount[] = []
  participants.forEach((id) => {
    const raw = draft.discounts[id]
    if (!raw?.trim()) return
    const value = parsePeso(raw)
    if (!Number.isFinite(value) || value < 0) errs.push("discount")
    else if (value > 0) discounts.push({ id, amount: value })
  })

  const treats: TreatGift[] = []
  draft.treats.forEach((treat) => {
    if (!participants.includes(treat.id)) return
    const sponsors = treat.sponsors.filter((id) => participants.includes(id))
    if (sponsors.includes(treat.id)) errs.push("treat-self")
    const row: TreatGift = { id: treat.id }
    if (sponsors.length) row.sponsors = sponsors
    if (treat.amount.trim()) {
      const value = parsePeso(treat.amount)
      if (!Number.isFinite(value) || !(value > 0)) errs.push("treat")
      else row.amount = value
    }
    treats.push(row)
  })
  if (treats.length && treats.length >= participants.length) errs.push("treat-all")
  if (treatCycle(treats.map((treat) => ({ ...treat, sponsors: treat.sponsors?.length ? treat.sponsors : participants.filter((id) => !treats.some((row) => row.id === id)) })))) {
    errs.push("treat-cycle")
  }

  const sc = !!draft.sc
  const discountSum = discounts.reduce((sum, row) => sum + row.amount, 0)
  if (discountSum > amount) errs.push("discount")
  const net = Math.max(0, amount - discountSum)
  const bill = net + (sc ? Math.round(net / 10) : 0)

  const payerRows = draft.payers.filter((row) => roster.includes(row.id))
  const payers: PayerPart[] = []
  if (payerRows.length > 1) {
    let paid = 0
    payerRows.forEach((row) => {
      const value = parsePeso(row.amount)
      if (!Number.isFinite(value) || !(value > 0)) errs.push("payers")
      else {
        payers.push({ id: row.id, amount: value })
        paid += value
      }
    })
    if (paid !== bill) errs.push("payers-sum")
  }
  const payer = payers[0]?.id || draft.payer
  if (!roster.includes(payer)) errs.push("payer")

  if (amount > 1e11) errs.push("too-big")

  const preview: DraftExpense = {
    title: titleCaseText(draft.title).slice(0, 80),
    amount: amount > 0 ? amount : 0,
    sc,
    payer,
    method,
    ex: [],
    items: method === "item" ? items : [],
    splitVersion: SPLIT_VERSION,
    participants,
    ...(method === "custom" ? { customKind: draft.customKind as CustomKind, custom } : {}),
    ...(payers.length > 1 ? { payers } : {}),
    ...(treats.length ? { treats } : {}),
    ...(discounts.length ? { discounts } : {}),
  }

  if (!errs.length && preview.amount > 0) {
    const shares = sharesOf(trip, { ...preview, at: existing?.at ?? 1 })
    const shareSum = Object.values(shares).reduce((sum, value) => sum + value, 0)
    if (shareSum !== totalOf(preview)) errs.push("split")
    treats.forEach((treat) => {
      const before = sharesOf(trip, { ...preview, treats: undefined, at: existing?.at ?? 1 })
      const cap = before[treat.id] || 0
      if (treat.amount != null && treat.amount > cap) errs.push("treat-amount")
      if (!(cap > 0)) errs.push("treat")
    })
    discounts.forEach((row) => {
      const before = distributeSafe(trip, preview, existing)
      if (row.amount > (before[row.id] || 0)) errs.push("discount")
    })
  }

  return { e: preview, errs }
}

function distributeSafe(trip: Trip, preview: DraftExpense, existing?: Expense | null) {
  return sharesOf(trip, { ...preview, discounts: undefined, treats: undefined, sc: false, at: existing?.at ?? 1 })
}

export function draftErrorMessage(errs: string[], lang: Lang) {
  const first = errs[0]
  const tl = uiLang(lang) === "tl"
  if (first === "title") return tl ? "Lagyan ng pangalan ang gastos." : "Give this expense a name."
  if (first === "items") return tl ? "Mag-add ng kahit isang item." : "Add at least one item."
  if (first?.startsWith("item-decimals-")) {
    return tl
      ? "Hanggang 2 decimal places lang (centavos, e.g. ₱12.50)"
      : "Up to 2 decimal places (centavos, e.g. ₱12.50)"
  }
  if (first?.startsWith("item-price-")) {
    return tl
      ? "Maglagay ng halagang mas mataas sa ₱0.00"
      : "Enter an amount higher than ₱0.00"
  }
  if (first?.startsWith("item-eaters-")) {
    return tl
      ? "Item " + (Number(first.slice(12)) + 1) + ": sino ang kumain?"
      : "Item " + (Number(first.slice(12)) + 1) + ": who ate this?"
  }
  if (first === "decimals") return tl ? "Hanggang 2 decimal places lang (centavos, e.g. ₱12.50)" : "Up to 2 decimal places (centavos, e.g. ₱12.50)"
  if (first === "amount") return tl ? "Maglagay ng halagang mas mataas sa ₱0.00" : "Enter an amount higher than ₱0.00"
  if (first === "ex") return tl ? "Sino ang hindi kasama?" : "Who is left out?"
  if (first === "ex-all") return tl ? "Hindi puwedeng lahat excluded." : "Someone has to split this."
  if (first === "participants") return tl ? "Pumili ng kahit isang kasali." : "Pick at least one person to split this."
  if (first === "custom" || first === "custom-sum") return tl ? "Dapat tumugma ang custom amounts sa bill." : "Custom amounts must add up to the bill."
  if (first === "custom-percent") return tl ? "Dapat 100% ang total ng porsyento." : "Percentages must add up to 100%."
  if (first === "treat" || first === "treat-all") return tl ? "May kailangang sumalo sa libre." : "Someone has to cover the treat."
  if (first === "treat-self") return tl ? "Hindi puwedeng sagutin ang sariling libre." : "A person cannot cover their own treat."
  if (first === "treat-cycle") return tl ? "May paikot na libre. Ayusin kung sino ang sasagot." : "Treats cannot cover each other in a loop."
  if (first === "treat-amount") return tl ? "Mas malaki ang libre kaysa sa share." : "A treat cannot be more than that person's share."
  if (first === "discount") return tl ? "Sobra ang discount sa share." : "A discount cannot be more than that person's share."
  if (first === "payers" || first === "payers-sum") return tl ? "Dapat tumugma ang mga nagbayad sa total." : "Payer amounts must add up to the bill."
  if (first === "payer") return tl ? "Sino ang nagbayad?" : "Who paid?"
  if (first === "split") return tl ? "Hindi pantay ang hatian. I-check ang split." : "This split does not add up. Check the amounts."
  if (first === "too-big") return tl ? "Masyadong malaki ang amount." : "That amount is too large."
  return tl ? "May mali sa form." : "Check the form and try again."
}

export function namesList(trip: Trip, ids: string[]) {
  return ids.map((id) => memberOf(trip, id).name).join(", ")
}
