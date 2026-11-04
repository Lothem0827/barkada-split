"use client"

import { InviteButton } from "@/components/barkada/invite-button"
import { TallyMascot } from "@/components/barkada/tally-mascot"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function PendingMembersBanner({
  lang,
  count,
  onInvite,
}: {
  lang: Lang
  count: number
  onInvite: () => void
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-4xl bg-card p-6">
      <div className="flex min-w-0 items-center gap-3">
        <TallyMascot />
        <p className="min-w-0 font-heading text-base font-bold text-foreground wrap-break-word">
          {t(lang, "inviteLeft").replace("{n}", String(count))}
        </p>
      </div>
      <InviteButton onClick={onInvite}>{t(lang, "inviteAction")}</InviteButton>
    </div>
  )
}
