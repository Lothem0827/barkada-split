import type { Tab } from "@/lib/types"

export type TripDeepLink = {
  tab?: Extract<Tab, "gastos" | "hatian" | "barkada">
  /** Settle card key (`from>to`) to target on the Settle tab. */
  focus?: string
}

const TABS = ["gastos", "hatian", "barkada"] as const

/** Parse the query string used by notification deep links on `/lakad/[id]`. */
export function parseTripDeepLink(search: string): TripDeepLink | null {
  if (!search) return null
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const tabRaw = params.get("tab")
  const tab = (TABS as readonly string[]).includes(tabRaw ?? "")
    ? (tabRaw as TripDeepLink["tab"])
    : undefined
  const focusRaw = params.get("focus")
  const focus = focusRaw && focusRaw.trim() ? focusRaw.trim().slice(0, 160) : undefined
  if (!focus && !tab) return null
  return { tab: focus ? "hatian" : tab, focus }
}
