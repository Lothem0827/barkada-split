"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { ChevronRightIcon, CircleAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { AttentionItem } from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { peso } from "@/lib/calc"
import { memberName, type Lang, type Trip } from "@/lib/types"

function attentionCopy(item: AttentionItem, trip: Trip, lang: Lang) {
  if (item.kind === "nudge") {
    return {
      title: t(lang, "homeNudgeRow")
        .replace("{name}", memberName(trip, item.fromId || ""))
        .replace("{amt}", peso(item.amount || 0))
        .replace("{trip}", trip.name),
      cta: t(lang, "homeSettleCta"),
    }
  }
  if (item.kind === "confirm") {
    return {
      title: t(lang, "homePayRow")
        .replace("{name}", memberName(trip, item.fromId || ""))
        .replace("{amt}", peso(item.amount || 0))
        .replace("{trip}", trip.name),
      cta: t(lang, "homeConfirmCta"),
    }
  }
  if (item.fromId && item.expenseTitle) {
    return {
      title: t(lang, "homeEditReviewRow")
        .replace("{name}", memberName(trip, item.fromId))
        .replace("{title}", item.expenseTitle)
        .replace("{trip}", trip.name),
      cta: t(lang, "homeReviewCta"),
    }
  }
  if (item.editOnly) {
    return {
      title: t(lang, "homeEditReviewMany")
        .replace("{n}", String(item.count || 0))
        .replace("{trip}", trip.name),
      cta: t(lang, "homeReviewCta"),
    }
  }
  return {
    title: t(lang, "homeReviewRow")
      .replace("{n}", String(item.count || 0))
      .replace("{trip}", trip.name),
    cta: t(lang, "homeReviewCta"),
  }
}

export function HomeAttentionCard({
  item,
  trip,
  lang,
  onOpen,
}: {
  item: AttentionItem
  trip: Trip
  lang: Lang
  onOpen: () => void
}) {
  const copy = attentionCopy(item, trip, lang)
  const icon =
    item.kind === "review" ? (
      <CircleAlertIcon className="size-4 text-[color:var(--color-owe-foreground)]" />
    ) : item.kind === "confirm" ? (
      <DesignIcon name="selected" className="size-4 text-brand-muted" />
    ) : (
      <DesignIcon name="nudge" className="size-4 text-[color:var(--color-owed-foreground)]" />
    )
  const iconClass =
    item.kind === "review"
      ? "bg-owe"
      : item.kind === "confirm"
        ? "bg-success"
        : "bg-owed"

  return (
    <div
      role="button"
      tabIndex={0}
      className="rounded-3xl bg-card p-5 transition-colors hover:bg-card/90"
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onOpen()
        }
      }}
    >
      <div className="flex items-center gap-3">
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-full ${iconClass}`}>
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold text-foreground">{copy.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{trip.name}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={item.kind === "review" ? "brand" : "ghost"}
          className={item.kind === "review" ? "rounded-full px-4" : "rounded-full px-2.5 text-brand-muted"}
          onClick={(event) => {
            event.stopPropagation()
            onOpen()
          }}
        >
          <span>{copy.cta}</span>
          {item.kind === "review" ? null : <ChevronRightIcon className="size-4" />}
        </Button>
      </div>
    </div>
  )
}
