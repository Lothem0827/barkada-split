"use client"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { SettleBalanceButton } from "@/components/ui/tally-button-compose"
import { peso, transfers, wrappedStats } from "@/lib/calc"
import { t } from "@/lib/i18n"
import type { Lang, Trip } from "@/lib/types"

export function ExpenseSummaryCard({
  trip,
  viewerId,
  lang,
  now,
  onSettle,
}: {
  trip: Trip
  viewerId: string
  lang: Lang
  now: number
  onSettle: () => void
}) {
  const stats = wrappedStats(trip, now)
  const legs = transfers(trip)
  const totalIOwe = legs.filter((leg) => leg.from === viewerId).reduce((sum, leg) => sum + leg.amount, 0)
  const others = legs.filter((leg) => leg.from !== viewerId).reduce((sum, leg) => sum + leg.amount, 0)
  const span = totalIOwe + others
  const oweShare = span > 0 ? totalIOwe / span : 0
  const othersShare = span > 0 ? others / span : 0

  return (
    <div className="w-full rounded-4xl bg-card p-6">
      <div className="flex flex-col gap-4">
        <p className="text-lg font-medium text-muted-foreground">{t(lang, "totalGastos")}</p>
        <AmountDisplay
          size="lg"
          cents={stats.total}
          centsClassName="text-muted-foreground/60"
        />
        <div className="flex flex-col gap-3">
          <div className="flex h-4 w-full gap-1">
            {span === 0 ? (
              <div className="h-full w-full rounded-md bg-muted" />
            ) : (
              <>
                {oweShare > 0 ? (
                  <div
                    className="h-full min-w-2 rounded-md bg-meter-owe"
                    style={{ flexGrow: oweShare, flexBasis: 0 }}
                  />
                ) : null}
                {othersShare > 0 ? (
                  <div
                    className="h-full min-w-2 rounded-md bg-meter-others"
                    style={{ flexGrow: othersShare, flexBasis: 0 }}
                  />
                ) : (
                  <div className="h-full min-w-2 flex-1 rounded-md bg-meter-others" />
                )}
              </>
            )}
          </div>
          <div className="flex items-center justify-between text-sm">
            <p className="font-medium text-muted-foreground">
              {t(lang, "youOwe")}{" "}
              <span className="font-black text-muted-foreground">{peso(totalIOwe)}</span>
            </p>
            <p className="font-medium text-muted-foreground/60">{t(lang, "othersLabel")}</p>
          </div>
        </div>
        {totalIOwe > 0 ? (
          <div className="flex items-center justify-center p-3">
            <SettleBalanceButton onClick={onSettle} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
