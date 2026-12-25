"use client"

import { BottomNavigationBar } from "@/components/ui/bottom-navigation-bar"
import { type TripTab } from "@/components/ui/trip-tab-navigation"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { type Lang, type Tab } from "@/lib/types"

const TO_TRIP: Record<Exclude<Tab, "home" | "activity">, TripTab> = {
  gastos: "expense",
  hatian: "settle",
  barkada: "friends",
}

const TO_STORE: Record<TripTab, Exclude<Tab, "home" | "activity">> = {
  expense: "gastos",
  settle: "hatian",
  friends: "barkada",
}

export function BottomNav({ lang, onAdd }: { lang: Lang; onAdd?: () => void }) {
  const { state, setTab } = useBarkada()
  const tripTab =
    state.tab === "home" || state.tab === "activity"
      ? "expense"
      : TO_TRIP[state.tab]

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-center px-4 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      <BottomNavigationBar
        value={tripTab}
        onValueChange={(next) => setTab(TO_STORE[next])}
        onAdd={onAdd}
        addLabel={t(lang, "add")}
        className="min-w-0"
      />
    </div>
  )
}
