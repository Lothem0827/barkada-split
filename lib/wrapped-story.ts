import { dayStr, fmtDays, wrappedStats } from "@/lib/calc"
import { t } from "@/lib/i18n"
import type { Lang, Trip } from "@/lib/types"

export const WRAPPED_STORY_MS = 5000

export type WrappedSlideId =
  | "intro"
  | "bigNumber"
  | "memories"
  | "financier"
  | "libre"
  | "fastest"
  | "tampo"
  | "verdict"
  | "receipt"

export function wrappedStorySlides(trip: Trip, now: number): WrappedSlideId[] {
  const stats = wrappedStats(trip, now)
  const slides: WrappedSlideId[] = ["intro", "bigNumber", "memories"]
  if (stats.financier) slides.push("financier")
  if (stats.libreMagnet) slides.push("libre")
  if (stats.fastest) slides.push("fastest")
  if (stats.tampo || trip.expenses.length > 0) slides.push("tampo")
  slides.push("verdict", "receipt")
  return slides
}

export function wrappedSlideIsDark(id: WrappedSlideId) {
  return id === "intro" || id === "financier" || id === "libre" || id === "fastest" || id === "tampo"
}

export function wrappedShareOfTrip(part: number, total: number) {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

export function wrappedTampoDetail(stats: ReturnType<typeof wrappedStats>, lang: Lang) {
  if (!stats.tampo) return t(lang, "noTampo")
  const delay = (stats.tampoKind === "now" ? t(lang, "counting") : t(lang, "maxLate")).replace(
    "{d}",
    dayStr(stats.tampo.value, lang)
  )
  if (stats.seenZoner && stats.seenZoner.id === stats.tampo.id && stats.seenZoner.value > 0) {
    return delay + " • " + t(lang, "seenZoner").replace("{n}", String(stats.seenZoner.value))
  }
  return delay
}

export function wrappedFastestDetail(stats: ReturnType<typeof wrappedStats>, lang: Lang) {
  if (!stats.fastest) return t(lang, "noPay")
  return t(lang, "avgPay").replace("{d}", fmtDays(stats.fastest.value, lang))
}
