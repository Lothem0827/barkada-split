import { seed } from "@/lib/seed"
import { isSeedTripId } from "@/lib/merge-trip"
import type { Trip } from "@/lib/types"

const demo = seed(1_700_000_000_000)

export const fixtureTrip: Trip = demo.lakads[0]
export const fixtureTripBaguio: Trip = demo.lakads[1]
export const fixtureLang = demo.lang
export const fixtureViewerId = demo.as
export const fixtureNow = 1_700_000_000_000

export function hasSeedTrip(lakads: { id: string }[]) {
  return lakads.some((trip) => isSeedTripId(trip.id))
}
