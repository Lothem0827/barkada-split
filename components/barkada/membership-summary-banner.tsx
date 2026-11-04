"use client"

import { InviteButton } from "@/components/barkada/invite-button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function MembershipSummaryBanner({
  joinCode,
  joined,
  waiting,
  lang,
  onInvite,
  showInvite = true,
}: {
  joinCode: string
  joined: number
  waiting: number
  lang: Lang
  onInvite: () => void
  showInvite?: boolean
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 overflow-hidden rounded-4xl bg-card p-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-lg font-semibold text-foreground">{joinCode}</p>
        <p className="text-sm font-medium text-muted-foreground">
          {t(lang, "joinedWaiting")
            .replace("{joined}", String(joined))
            .replace("{waiting}", String(waiting))}
        </p>
      </div>
      {showInvite ? (
        <InviteButton onClick={onInvite}>{t(lang, "inviteAction")}</InviteButton>
      ) : null}
    </div>
  )
}
