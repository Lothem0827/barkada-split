"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { CloudOffIcon } from "lucide-react"

import { t } from "@/lib/i18n"
import { useBarkadaStore } from "@/lib/store"
import { useSyncStatus } from "@/lib/sync-status"
import { cn } from "cn"

export function SyncStatusPill({ className }: { className?: string }) {
  const lang = useBarkadaStore((store) => store.state.lang)
  const phase = useSyncStatus((store) => store.phase)
  const pending = useSyncStatus((store) => store.pending)

  if (phase === "idle" || (phase === "synced" && pending === 0)) return null

  const label =
    phase === "offline"
      ? t(lang, "syncOffline")
      : phase === "error"
        ? t(lang, "syncError")
        : phase === "syncing"
          ? t(lang, "syncSyncing")
          : pending > 0
            ? t(lang, "syncPending").replace("{n}", String(pending))
            : t(lang, "syncSyncing")

  const tone =
    phase === "offline"
      ? "bg-muted text-muted-foreground"
      : phase === "error"
        ? "bg-alert-warning text-alert-warning-foreground"
        : "bg-card text-muted-foreground"

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        tone,
        className
      )}
    >
      {phase === "offline" ? (
        <CloudOffIcon className="size-3 shrink-0" />
      ) : (
        <DesignIcon name="reset" className={cn("size-3 shrink-0", phase === "syncing" && "animate-spin")} />
      )}
      <span className="truncate">{label}</span>
    </span>
  )
}
