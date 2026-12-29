"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { Button } from "@/components/ui/button"
import { peso, pesoParts } from "@/lib/calc"
import { t, type CopyKey } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function HomeBalanceCard({
  lang,
  totalIOwe,
  totalOwedToMe,
  overallNet,
  tripCount,
  settledCount,
  onSettle,
}: {
  lang: Lang
  totalIOwe: number
  totalOwedToMe: number
  overallNet: number
  tripCount: number
  settledCount: number
  onSettle: () => void
}) {
  const parts = pesoParts(overallNet === 0 ? 0 : overallNet)
  const span = totalIOwe + totalOwedToMe
  const oweShare = span > 0 ? totalIOwe / span : 0
  const collectShare = span > 0 ? totalOwedToMe / span : 0
  const settledShare = tripCount > 0 ? settledCount / tripCount : 0
  const amountClass =
    overallNet < 0
      ? "text-destructive"
      : overallNet > 0
        ? "text-brand-muted"
        : "text-foreground"
  const centsClass =
    overallNet < 0
      ? "text-meter-soft"
      : overallNet > 0
        ? "text-brand/50"
        : "text-muted-foreground"
  const labelKey: CopyKey =
    overallNet > 0 ? "homeOverallCollect" : overallNet < 0 ? "homeOverall" : "homeOverallSquare"

  return (
    <div className="rounded-4xl bg-card p-6">
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-lg font-medium text-muted-foreground">{t(lang, labelKey)}</p>
          <div className="inline-flex items-center gap-1 rounded-full bg-background px-3 py-1 text-sm font-semibold text-foreground">
            <span>{t(lang, "homeAcrossTrips")}</span>
            <DesignIcon name="expandProfileMenu" className="size-3.5 text-muted-foreground" />
          </div>
        </div>
        <p className={`flex items-baseline gap-1 font-heading font-bold tabular-nums ${amountClass}`}>
          <span className="text-amount leading-none">
            {overallNet > 0 ? "+" : ""}
            {parts.sign}
            {parts.whole}
          </span>
          {parts.cents ? (
            <span className={`text-2xl leading-8 ${centsClass}`}>{parts.cents}</span>
          ) : null}
        </p>
        <div className="flex flex-col gap-3">
          <div className="flex h-4 w-full gap-1">
            {span === 0 ? (
              <div className="h-full w-full rounded-md bg-muted" />
            ) : (
              <>
                {collectShare > 0 ? (
                  <div
                    className="h-full min-w-2 rounded-md bg-brand"
                    style={{ flexGrow: collectShare, flexBasis: 0 }}
                  />
                ) : null}
                <div
                  className="h-full min-w-2 rounded-md bg-[color:var(--color-meter-owe)]"
                  style={oweShare > 0 ? { flexGrow: oweShare, flexBasis: 0 } : { flex: 1 }}
                />
              </>
            )}
          </div>
          <div className="flex items-center justify-between text-sm font-medium">
            <span>
              {t(lang, "homeSettledShare").replace("{n}", String(Math.round(settledShare * 100)))}
            </span>
            <span className="text-muted-foreground">{t(lang, "homeOthers")}</span>
          </div>
        </div>
        {totalIOwe > 0 ? (
          <div className="flex justify-center pt-1">
            <Button
              type="button"
              variant="brandLink"
              className="h-auto min-h-0 px-0 text-base"
              onClick={onSettle}
            >
              <DesignIcon name="settlement" className="size-3.5" data-icon="inline-start" />
              {t(lang, "homeSettleNow")}
            </Button>
          </div>
        ) : totalOwedToMe > 0 ? (
          <div className="flex justify-center pt-1 text-sm font-semibold text-muted-foreground">
            {t(lang, "homeCollectingAmt").replace("{amt}", peso(totalOwedToMe))}
          </div>
        ) : (
          <div className="flex justify-center pt-1 text-sm font-semibold text-muted-foreground">
            {t(lang, "homeAllSquare")}
          </div>
        )}
      </div>
    </div>
  )
}
