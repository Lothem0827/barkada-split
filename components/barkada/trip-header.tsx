"use client"

import Link from "next/link"
import { HouseIcon, Link2Icon, SettingsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function TripHeader({
  lang,
  tripName,
  joinCode,
  showJoinCode,
  onJoinCode,
  onSettings,
}: {
  lang: Lang
  tripName: string
  joinCode: string
  showJoinCode: boolean
  onJoinCode: () => void
  onSettings: () => void
}) {
  return (
    <header className="flex items-center justify-between gap-2 bg-surface px-4 pt-[max(12px,env(safe-area-inset-top))] py-5">
      <Link
        href="/"
        aria-label={t(lang, "home")}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-header bg-card text-foreground"
      >
        <HouseIcon className="size-5" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2">
        <h1 className="w-full text-center font-heading text-xl font-bold text-foreground wrap-break-word">
          {tripName}
        </h1>
        {showJoinCode ? (
          <button
            type="button"
            onClick={onJoinCode}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-code text-foreground"
          >
            <Link2Icon className="size-4 shrink-0 text-muted-foreground" />
            {joinCode}
          </button>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-10 shrink-0 rounded-header bg-card"
        aria-label={t(lang, "settingsBtn")}
        title={t(lang, "settingsBtn")}
        onClick={onSettings}
      >
        <SettingsIcon className="size-5" />
      </Button>
    </header>
  )
}
