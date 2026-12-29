"use client"

import { DesignIcon } from "@/components/design-system/icons"

import type { ReactNode } from "react"
import { BanknoteIcon, MegaphoneIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { TallyButton } from "@/components/ui/tally-button"
import { daysOwed, fmtAgoFine, lvl, peso } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { activeMembers, memberName, sulkStartForTrip, type Lang, type Trip } from "@/lib/types"
import { cn } from "cn"

const LEVEL_BAR = ["bg-l0", "bg-l1", "bg-l2", "bg-l3", "bg-l4"] as const

/**
 * In-app "someone nudged you" banner, shared by the Home quick actions and
 * the trip tabs so both read as the same notification card.
 */
export function NudgeBanner({
  trip,
  lang,
  fromId,
  toId,
  amount,
  message,
  ts,
  now,
  clampMessage = false,
  bare = false,
  indicator,
  onPay,
  onClose,
  className,
}: {
  trip: Trip
  lang: Lang
  /** Member who sent the nudge (shown on the avatar + meta line). */
  fromId: string
  /** Member being nudged (the viewer). */
  toId: string
  amount: number
  message: string
  ts: number
  now: number
  /** Shorten the message to a preview (Home card); the trip banner shows it all. */
  clampMessage?: boolean
  /** Render only the content (no card background/radius/ring) inside a shared card shell. */
  bare?: boolean
  /** Pager dots shown above the Pay button in the same right-hand column. */
  indicator?: ReactNode
  onPay: () => void
  onClose: () => void
  className?: string
}) {
  const fromName = memberName(trip, fromId)
  const viewerName = memberName(trip, toId)
  const toneIndex = Math.max(
    0,
    activeMembers(trip).findIndex((member) => member.id === fromId)
  )
  const level = lvl(daysOwed(trip, toId, now), sulkStartForTrip(trip))
  const ago = fmtAgoFine(ts, now, lang)

  return (
    <section
      aria-label={t(lang, "incomingNudgeTitle").replace("{name}", viewerName)}
      className={cn(
        "relative animate-in overflow-hidden p-5 fade-in-0 slide-in-from-top-1 duration-200 motion-reduce:animate-none",
        bare ? "flex h-full w-full flex-col" : "rounded-4xl bg-card ring-1 ring-brand/15",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-1.5",
          LEVEL_BAR[level] ?? LEVEL_BAR[0]
        )}
      />

      <div className="flex items-start gap-3 pl-1.5">
        <div className="relative shrink-0">
          <TallyAvatar name={fromName} toneIndex={toneIndex} size="default" />
          <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-brand-foreground ring-2 ring-card">
            <MegaphoneIcon className="size-3" aria-hidden />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-2xs font-bold tracking-wide text-brand-muted uppercase">
            {t(lang, "nudge")} · {trip.name}
          </p>
          <p className="mt-1 font-heading text-base leading-snug font-bold text-foreground">
            {t(lang, "incomingNudgeTitle").replace("{name}", viewerName)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(lang, "incomingNudgeFrom")
              .replace("{name}", fromName)
              .replace("{ago}", ago)}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t(lang, "nudgeClose")}
          className="-mt-1.5 -mr-1.5 size-7 shrink-0 rounded-full px-0 text-muted-foreground"
          onClick={onClose}
        >
          <DesignIcon name="close" className="size-4" aria-hidden />
        </Button>
      </div>

      {message ? (
        <p
          className={cn(
            "mt-3.5 rounded-2xl rounded-tl-md bg-surface px-3.5 py-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap wrap-break-word",
            clampMessage ? "line-clamp-4" : null
          )}
        >
          {message}
        </p>
      ) : null}

      {bare && indicator ? (
        <div className="mt-auto flex items-stretch justify-between gap-3 pt-4">
          <p className="self-center text-xs font-semibold text-brand-muted">
            {t(lang, "incomingNudgeHighlight").replace("{amt}", peso(amount))}
          </p>
          <div className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch">
            {indicator}
            <TallyButton type="button" size="lg" className="h-12" onClick={onPay}>
              <BanknoteIcon data-icon="inline-start" />
              {t(lang, "nudgePay").replace("{amt}", peso(amount))}
            </TallyButton>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5">
          <p className="text-xs font-semibold text-brand-muted">
            {t(lang, "incomingNudgeHighlight").replace("{amt}", peso(amount))}
          </p>
          <TallyButton type="button" size="lg" className="h-12 w-full" onClick={onPay}>
            <BanknoteIcon data-icon="inline-start" />
            {t(lang, "nudgePay").replace("{amt}", peso(amount))}
          </TallyButton>
        </div>
      )}
    </section>
  )
}
