import type { Expense } from "@/lib/types"

export type PendingExpenseMap = Record<string, string[]>

export function pendingExpenseIds(map: PendingExpenseMap | undefined, tripId: string) {
  return map?.[tripId] || []
}

/**
 * Track which expense rows in a trip have local changes not yet written online.
 * Store mutations keep unchanged rows by reference, so a new object means the
 * row was added or edited (including status/photo/pending-edit changes).
 */
export function trackExpenseChanges(
  map: PendingExpenseMap,
  tripId: string,
  prev: Expense[],
  next: Expense[]
): PendingExpenseMap {
  const prevById = new Map(prev.map((row) => [row.id, row]))
  const present = new Set(next.map((row) => row.id))
  const nextIds = (map[tripId] || []).filter((id) => present.has(id))
  const seen = new Set(nextIds)
  for (const row of next) {
    if (prevById.get(row.id) === row) continue
    if (seen.has(row.id)) continue
    seen.add(row.id)
    nextIds.push(row.id)
  }
  const current = map[tripId] || []
  if (nextIds.length === current.length && nextIds.every((id, index) => id === current[index])) {
    return map
  }
  if (!nextIds.length) return clearPendingExpenseIds(map, tripId)
  return { ...map, [tripId]: nextIds }
}

export function clearPendingExpenseIds(map: PendingExpenseMap, tripId: string): PendingExpenseMap {
  if (!(tripId in map)) return map
  const next = { ...map }
  delete next[tripId]
  return next
}
