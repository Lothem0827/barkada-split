"use client"

import { Link2Icon, UsersIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { pesoParts } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { activeMembers, initial, type Lang, type Trip } from "@/lib/types"

const AVATAR_TONES = [
  "bg-l2 text-foreground",
  "bg-brand text-brand-foreground",
  "bg-l1 text-foreground",
  "bg-l3 text-foreground",
  "bg-l4 text-brand-foreground",
] as const

export function HomeTripCard({
  trip,
  lang,
  badgeLabel,
  badgeVariant,
  totalCents,
  onOpen,
}: {
  trip: Trip
  lang: Lang
  badgeLabel: string
  badgeVariant: "success" | "owe" | "owed"
  totalCents: number
  onOpen: () => void
}) {
  const members = activeMembers(trip)
  const total = pesoParts(totalCents)

  return (
    <Card
      role="button"
      tabIndex={0}
      className="min-h-32 cursor-pointer gap-0 rounded-4xl border-0 bg-card py-0 text-left shadow-none"
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onOpen()
        }
      }}
    >
      <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-1">
            <p className="truncate text-base font-semibold text-foreground">{trip.name}</p>
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-code text-muted-foreground">
              <Link2Icon className="size-4 shrink-0" aria-hidden />
              <span className="uppercase">{trip.joinCode}</span>
            </div>
          </div>
          <Badge variant={badgeVariant} className="shrink-0">
            {badgeLabel}
          </Badge>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <AvatarGroup className="-space-x-1.5">
              {members.slice(0, 4).map((member, index) => (
                <Avatar
                  key={member.id}
                  size="sm"
                  className={`size-5 border border-card ${AVATAR_TONES[index % AVATAR_TONES.length]}`}
                >
                  <AvatarFallback className="bg-transparent text-2xs font-bold text-inherit">
                    {initial(member.name)}
                  </AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <UsersIcon className="size-4 shrink-0" aria-hidden />
              {t(lang, "homeFriendsCount").replace("{n}", String(members.length))}
            </span>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-medium text-muted-foreground">{t(lang, "homeTotalExp")}</p>
            <p className="font-heading font-bold tabular-nums">
              <span className="text-lg leading-7 text-foreground">
                {total.sign}
                {total.whole}
              </span>
              <span className="text-sm text-muted-foreground">{total.cents}</span>
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
