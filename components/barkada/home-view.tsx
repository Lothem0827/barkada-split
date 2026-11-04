"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { FunnelIcon, PalmtreeIcon, PlusIcon, QrCodeIcon } from "lucide-react"

import { HomeBalanceCard } from "@/components/barkada/home-balance-card"
import { HomeTripCard } from "@/components/barkada/home-trip-card"
import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { balances, peso, wrappedStats } from "@/lib/calc"
import {
  homeSeat,
  homeTotals,
  isActiveTrip,
  isSettledTrip,
} from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"

export function HomeView({
  onNewTrip,
  onJoin,
}: {
  onNewTrip: () => void
  onJoin: () => void
}) {
  const router = useRouter()
  const { state, now, openTrip } = useBarkada()
  const { lang, lakads, profile, authUid, as } = state
  const [bucket, setBucket] = useState<"active" | "settled">("active")
  const ids = { authUid, profileName: profile.name, as }

  const totals = useMemo(() => homeTotals(lakads, ids), [lakads, authUid, profile.name, as])
  const active = lakads.filter(isActiveTrip)
  const settled = lakads.filter(isSettledTrip)
  const shown = bucket === "active" ? active : settled

  function open(id: string, tab?: "gastos" | "hatian") {
    openTrip(id, tab)
    router.push("/lakad/" + id)
  }

  function settleFirstOwe() {
    for (const trip of lakads) {
      const seat = homeSeat(trip, ids)
      if (!seat) continue
      const net = balances(trip)[seat.id] || 0
      if (net < 0) {
        open(trip.id, "hatian")
        return
      }
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <HomeBalanceCard
        lang={lang}
        totalIOwe={totals.totalIOwe}
        totalOwedToMe={totals.totalOwedToMe}
        overallNet={totals.overallNet}
        onSettle={settleFirstOwe}
      />

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 px-2">
          <h2 className="min-w-0 flex-1 font-heading text-lg font-bold text-foreground">
            {t(lang, "homeYourTrips")}
          </h2>
          <Select
            value={bucket}
            onValueChange={(value) => {
              if (value === "active" || value === "settled") setBucket(value)
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-auto w-auto gap-1.5 border-0 bg-transparent px-0 py-0 text-base font-semibold text-brand-muted shadow-none focus-visible:ring-0 data-[size=sm]:h-auto [&_svg:last-child]:hidden"
            >
              <FunnelIcon className="size-3.5 text-brand-muted" />
              <span>{t(lang, "homeFilterBy")}</span>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="active">
                {t(lang, "homeActive").replace("{n}", String(active.length))}
              </SelectItem>
              <SelectItem value="settled">
                {t(lang, "homeSettled").replace("{n}", String(settled.length))}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {shown.length ? (
          <div className="flex flex-col gap-2">
            {shown.map((trip) => {
              const seat = homeSeat(trip, ids)
              const myNet = seat ? balances(trip)[seat.id] || 0 : 0
              const stats = wrappedStats(trip, now)
              const settledTrip = isSettledTrip(trip)
              const badgeVariant = settledTrip
                ? "success"
                : myNet < 0
                  ? "owe"
                  : myNet > 0
                    ? "owed"
                    : "success"
              const badgeLabel = settledTrip
                ? t(lang, "homeSettledPill")
                : myNet > 0
                  ? t(lang, "homeOwedPill").replace("{amt}", peso(myNet))
                  : myNet < 0
                    ? t(lang, "homeOwePill").replace("{amt}", peso(-myNet))
                    : t(lang, "homeSettledPill")
              return (
                <HomeTripCard
                  key={trip.id}
                  trip={trip}
                  lang={lang}
                  badgeLabel={badgeLabel}
                  badgeVariant={badgeVariant}
                  totalCents={stats.total}
                  onOpen={() => open(trip.id)}
                />
              )
            })}
          </div>
        ) : (
          <Empty className="border-0 bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PalmtreeIcon />
              </EmptyMedia>
              <EmptyTitle>{t(lang, "emptyHome")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20">
        <div className="pointer-events-auto flex gap-2 bg-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
          <Button size="dock" variant="inverse" onClick={onJoin}>
            <QrCodeIcon data-icon="inline-start" />
            {t(lang, "homeJoin")}
          </Button>
          <Button size="dock" variant="brand" onClick={onNewTrip}>
            <PlusIcon data-icon="inline-start" />
            {t(lang, "homeAddTrip")}
          </Button>
        </div>
      </div>
    </div>
  )
}
