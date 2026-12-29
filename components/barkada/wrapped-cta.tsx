"use client"

import { ReceiptIcon, SparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import { type Lang, type Trip } from "@/lib/types"

const HERO_GLOW =
  "min-h-[38px] shadow-[0_0_18px_color-mix(in_oklch,var(--primary)_55%,transparent)] active:scale-95"

export function WrappedCta({
  trip,
  variant,
  lang,
  onOpen,
}: {
  trip: Trip
  variant: "hero" | "celebrate" | "home" | "activity"
  lang: Lang
  onOpen: () => void
}) {
  if ((variant === "hero" || variant === "activity") && trip.expenses.length === 0) {
    return (
      <p
        className={
          variant === "activity"
            ? "px-2 text-sm leading-snug text-muted-foreground"
            : "max-w-[12rem] text-right text-xs leading-snug text-muted-foreground"
        }
      >
        {t(lang, "wrappedLocked")}
      </p>
    )
  }

  if (variant === "activity") {
    return (
      <Button className="w-full" size="lg" onClick={onOpen}>
        <SparklesIcon data-icon="inline-start" />
        {t(lang, "wrappedReceiptCta")}
      </Button>
    )
  }

  if (variant === "home") {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-7 px-2 text-xs"
        onClick={(event) => {
          event.stopPropagation()
          onOpen()
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <ReceiptIcon data-icon="inline-start" />
        {t(lang, "homeWrappedPill")}
      </Button>
    )
  }

  if (variant === "celebrate") {
    return (
      <Button size="lg" className="min-h-[46px] w-full" onClick={onOpen}>
        <ReceiptIcon data-icon="inline-start" />
        {t(lang, "wrappedOpenCta")}
      </Button>
    )
  }

  return (
    <Button className={HERO_GLOW} onClick={onOpen}>
      <SparklesIcon data-icon="inline-start" />
      {t(lang, "wrappedReceiptCta")}
    </Button>
  )
}
