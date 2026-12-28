"use client"

import {
  appHeaderClassName,
  appHeaderContentMinClassName,
} from "@/components/barkada/app-header"
import { ProfileMenuButton } from "@/components/ui/profile-menu-button"
import { SyncStatusPill } from "@/components/barkada/sync-status"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { cn } from "cn"

export function DashboardHeader({
  title,
  initial: mark,
  onProfile,
  className,
}: {
  title: string
  initial: string
  onProfile: () => void
  className?: string
}) {
  const { state } = useBarkada()

  return (
    <header className={cn(appHeaderClassName, "bg-transparent", className)}>
      <h1
        className={cn(
          appHeaderContentMinClassName,
          "flex min-w-0 flex-1 items-center font-heading text-3xl font-bold text-foreground wrap-break-word"
        )}
      >
        {title}
      </h1>
      <SyncStatusPill className="mr-2 shrink-0" />
      <ProfileMenuButton
        initial={mark}
        aria-label={t(state.lang, "openProfile")}
        onClick={onProfile}
      />
    </header>
  )
}
