"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { pesoParts } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { activeMembers, type Lang, type Trip } from "@/lib/types"

export function HomeTripCard({
  trip,
  lang,
  badgeLabel,
  badgeVariant,
  totalCents,
  className,
  onOpen,
}: {
  trip: Trip
  lang: Lang
  badgeLabel: string
  badgeVariant: "success" | "owe" | "owed"
  totalCents: number
  className?: string
  onOpen: () => void
}) {
  const members = activeMembers(trip)
  const total = pesoParts(totalCents)

  return (
    <Card
      role="button"
      tabIndex={0}
      className={`min-h-32 w-[21.5rem] shrink-0 cursor-pointer gap-0 rounded-4xl border-0 bg-card py-0 text-left shadow-none ${className ?? ""}`}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onOpen()
        }
      }}
    >
      <CardContent className="flex h-full flex-col justify-between gap-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-1">
            <p className="truncate text-base font-semibold text-foreground">{trip.name}</p>
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-code text-muted-foreground">
              <DesignIcon name="link" className="size-4 shrink-0" aria-hidden />
              <span className="uppercase">{trip.joinCode}</span>
            </div>
          </div>
          <Badge variant={badgeVariant} className="shrink-0">
            {badgeLabel}
          </Badge>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <DesignIcon name="friends" className="size-4 shrink-0" aria-hidden />
            {t(lang, "homeFriendsCount").replace("{n}", String(members.length))}
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-medium text-muted-foreground">{t(lang, "homeTotalExp")}</p>
            <p className="font-heading font-bold tabular-nums">
              <span className="text-lg leading-7 text-foreground">
                {total.sign}
                {total.whole}
              </span>
              {total.cents ? (
                <span className="text-sm text-muted-foreground">{total.cents}</span>
              ) : null}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
