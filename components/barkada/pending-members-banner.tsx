"use client"

import { PendingMembersBanner as PendingMembersBannerUi } from "@/components/ui/pending-members-banner"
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
    <PendingMembersBannerUi
      text={t(lang, "inviteLeft").replace("{n}", String(count))}
      onInvite={onInvite}
    />
  )
}
