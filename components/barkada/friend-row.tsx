"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { InviteButton } from "@/components/barkada/invite-button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function FriendRow({
  name,
  initial,
  toneClass,
  isTreasurer,
  status,
  showLock,
  showInvite,
  showMenu,
  lang,
  onInvite,
  onMenu,
  onLock,
}: {
  name: string
  initial: string
  toneClass: string
  isTreasurer: boolean
  status: "joined" | "unclaimed"
  showLock: boolean
  showInvite: boolean
  showMenu: boolean
  lang: Lang
  onInvite?: () => void
  onMenu?: () => void
  onLock?: () => void
}) {
  const label = isTreasurer ? `${name} (${t(lang, "treas")})` : name

  return (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar
          size="lg"
          className={`rounded-xl after:rounded-xl after:border-0 ${toneClass}`}
        >
          <AvatarFallback className="rounded-xl bg-transparent font-heading text-base font-bold text-inherit">
            {initial}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="truncate text-base font-semibold text-foreground">{label}</p>
          {status === "joined" ? (
            <Badge variant="success" className="rounded-lg px-1.5 py-1 text-2xs font-medium">
              {t(lang, "joined")}
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className="rounded-lg bg-muted px-1.5 py-1 text-2xs font-medium text-muted-foreground"
            >
              {t(lang, "unclaimed")}
            </Badge>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {showInvite && onInvite ? (
          <InviteButton onClick={onInvite}>{t(lang, "inviteSeat")}</InviteButton>
        ) : null}
        {showLock ? (
          onLock ? (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="size-6 rounded-lg bg-card text-foreground hover:bg-card"
              aria-label={t(lang, "resetLock")}
              onClick={onLock}
            >
              <DesignIcon name="memberAccessLock" className="size-4" />
            </Button>
          ) : (
            <span className="flex size-6 items-center justify-center rounded-lg bg-card text-foreground">
              <DesignIcon name="memberAccessLock" className="size-4" aria-hidden />
            </span>
          )
        ) : null}
        {showMenu && onMenu ? (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-6"
            aria-label={name}
            onClick={onMenu}
          >
            <DesignIcon name="moreExpenseActions" className="size-6" />
          </Button>
        ) : null}
      </div>
    </div>
  )
}
