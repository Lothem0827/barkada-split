"use client"

import { DesignIcon } from "@/components/design-system/icons"

import Link from "next/link"

import {
  appHeaderClassName,
  appHeaderContentMinClassName,
  appHeaderIconButtonClassName,
} from "@/components/barkada/app-header"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"
import { cn } from "cn"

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
    <header className={cn(appHeaderClassName, "bg-transparent")}>
      <Link
        href="/"
        aria-label={t(lang, "home")}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-header bg-card text-foreground"
      >
        <DesignIcon name="home" className="size-12" />
      </Link>
      <div
        className={cn(
          appHeaderContentMinClassName,
          "flex min-w-0 flex-1 flex-col items-center justify-center gap-2"
        )}
      >
        <h1 className="w-full text-center font-heading text-xl font-bold wrap-break-word text-foreground">
          {tripName}
        </h1>
        <div className="inline-flex h-4 items-center justify-center gap-1.5">
          {showJoinCode ? (
            <button
              type="button"
              onClick={onJoinCode}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-code text-foreground"
            >
              <DesignIcon
                name="link"
                className="size-4 shrink-0 text-muted-foreground"
              />
              {joinCode}
            </button>
          ) : null}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={appHeaderIconButtonClassName}
        aria-label={t(lang, "settingsBtn")}
        title={t(lang, "settingsBtn")}
        onClick={onSettings}
      >
        <DesignIcon name="settings" className="size-5" />
      </Button>
    </header>
  )
}
