"use client"

import { ArrowLeftRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { peso, pesoParts } from "@/lib/calc"
import { t, type CopyKey } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function HomeBalanceCard({
  lang,
  totalIOwe,
  totalOwedToMe,
  overallNet,
  onSettle,
}: {
  lang: Lang
  totalIOwe: number
  totalOwedToMe: number
  overallNet: number
  onSettle: () => void
}) {
  const parts = pesoParts(overallNet === 0 ? 0 : overallNet)
  const span = totalIOwe + totalOwedToMe
  const oweShare = span > 0 ? totalIOwe / span : 0
  const collectShare = span > 0 ? totalOwedToMe / span : 0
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
      <div className="flex flex-col gap-4">
        <p className="text-lg font-medium text-muted-foreground">{t(lang, labelKey)}</p>
        <p className={`flex items-baseline gap-1 font-heading font-extrabold tabular-nums ${amountClass}`}>
          <span className="text-4xl leading-10">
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
                {oweShare > 0 ? (
                  <div
                    className="h-full min-w-2 rounded-md bg-meter"
                    style={{ flexGrow: oweShare, flexBasis: 0 }}
                  />
                ) : null}
                <div
                  className="h-full min-w-2 flex-1 rounded-md bg-meter-soft"
                  style={
                    collectShare > 0
                      ? { flexGrow: collectShare, flexBasis: 0 }
                      : undefined
                  }
                />
              </>
            )}
          </div>
          <div className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            <span>
              {t(lang, "homeYouOweAmt").replace("{amt}", peso(totalIOwe))}
            </span>
            <span>
              {t(lang, "homeCollectingAmt").replace("{amt}", peso(totalOwedToMe))}
            </span>
          </div>
        </div>
        {totalIOwe > 0 ? (
          <div className="flex justify-center py-3">
            <Button
              type="button"
              variant="brandLink"
              className="h-auto min-h-0 px-0"
              onClick={onSettle}
            >
              <ArrowLeftRightIcon className="size-3.5" data-icon="inline-start" />
              {t(lang, "homeSettleNow")}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
