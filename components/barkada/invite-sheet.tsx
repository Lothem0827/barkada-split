"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { useEffect, useMemo, useState } from "react"
import { CopyIcon } from "lucide-react"
import { encode } from "uqr"

import { InvitePass } from "@/components/barkada/invite-pass"
import { PayerChip } from "@/components/barkada/payer-chip"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { avatarToneAt } from "@/lib/avatar-tones"
import { t } from "@/lib/i18n"
import { inviteUrl } from "@/lib/join-code"
import { copyText, shareOrCopy } from "@/lib/snapshot"
import { useBarkada } from "@/lib/store"
import { activeMembers } from "@/lib/types"

function QrSvg({ value, size, label }: { value: string; size: number; label: string }) {
  const qr = useMemo(() => (value ? encode(value, { ecc: "M", border: 2 }) : null), [value])
  const d = useMemo(() => {
    if (!qr) return ""
    const parts: string[] = []
    for (let y = 0; y < qr.size; y++) {
      const row = qr.data[y]
      for (let x = 0; x < qr.size; x++) {
        if (row[x]) parts.push(`M${x} ${y}h1v1h-1z`)
      }
    }
    return parts.join("")
  }, [qr])

  return (
    <svg
      width={size}
      height={size}
      viewBox={qr ? `0 0 ${qr.size} ${qr.size}` : "0 0 1 1"}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      className="block size-full text-brand"
    >
      <rect width="100%" height="100%" fill="white" />
      {d ? <path fill="currentColor" d={d} /> : null}
    </svg>
  )
}

export function InviteBarkadaSheet({
  open,
  onOpenChange,
  seatId,
  showSkip,
  onSkip,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  seatId?: string | null
  showSkip?: boolean
  onSkip?: () => void
}) {
  const { state, trip } = useBarkada()
  const { lang } = state
  const [copied, setCopied] = useState(false)
  const [msgCopied, setMsgCopied] = useState(false)
  const [selectedSeat, setSelectedSeat] = useState<string | null>(seatId ?? null)
  const [origin, setOrigin] = useState("")

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  useEffect(() => {
    if (!open) return
    setSelectedSeat(seatId ?? null)
    setCopied(false)
    setMsgCopied(false)
  }, [open, seatId])

  if (!trip) return null
  const live = trip
  const roster = activeMembers(live)
  const waiting = roster.filter((member) => !member.claimedByUid)
  const joined = roster.length - waiting.length
  const activeSeat =
    selectedSeat && roster.some((member) => member.id === selectedSeat) ? selectedSeat : null
  const seatForUrl =
    activeSeat && waiting.some((member) => member.id === activeSeat) ? activeSeat : undefined
  const target = seatForUrl ? live.members.find((member) => member.id === seatForUrl) : null
  const url = origin ? inviteUrl(live.joinCode, origin, seatForUrl) : ""
  const message = t(lang, "inviteMsg")
    .replace("{name}", live.name)
    .replace("{url}", url)
    .replace("{code}", live.joinCode)

  async function share() {
    const result = await shareOrCopy(url, live.name, message)
    if (result === "copied") {
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } else if (result === "manual") {
      await copyText(message)
    }
  }

  async function copyMessage() {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15)
    const ok = await copyText(message)
    if (ok) {
      setMsgCopied(true)
      window.setTimeout(() => setMsgCopied(false), 1500)
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto rounded-t-4xl border-0 bg-muted">
        <DrawerHeader className="gap-2">
          <DrawerTitle>
            {t(lang, "inviteSheetTitle")}
          </DrawerTitle>
          <DrawerDescription className="text-base font-medium text-muted-foreground">
            {t(lang, "inviteHint")}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
          <InvitePass
            roomLabel={t(lang, "roomCode")}
            joinCode={live.joinCode}
            qr={<QrSvg value={url} size={150} label={t(lang, "enlargeQr")} />}
            progressLabel={t(lang, "joinedOf")
              .replace("{joined}", String(joined))
              .replace("{total}", String(roster.length))}
            members={roster.map((member) => ({
              id: member.id,
              claimed: Boolean(member.claimedByUid),
            }))}
            recipientLabel={t(lang, "inviteWho")}
            recipients={
              <>
                <PayerChip
                  name={t(lang, "inviteEveryone")}
                  selected={!activeSeat}
                  leading={
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground">
                      <DesignIcon name="friends" className="size-2.5" aria-hidden />
                    </span>
                  }
                  onClick={() => setSelectedSeat(null)}
                />
                {roster.map((member, index) => (
                  <PayerChip
                    key={member.id}
                    name={member.name}
                    tone={avatarToneAt(index)}
                    selected={activeSeat === member.id}
                    onClick={() => setSelectedSeat(member.id)}
                  />
                ))}
              </>
            }
          />
        </div>

        <DrawerFooter className="gap-2 border-0 bg-transparent px-4 pt-2 backdrop-blur-none">
          <Button
            size="lg"
            variant="secondary"
            className="w-full flex-1"
            onClick={() => void share()}
            disabled={!url}
          >
            <DesignIcon name="link" data-icon="inline-start" />
            {copied
              ? t(lang, "inviteCopiedGc")
              : target
                ? t(lang, "shareInvitePersonal").replace("{name}", target.name)
                : t(lang, "shareInvite")}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="w-full flex-1"
            onClick={() => void copyMessage()}
            disabled={!url}
          >
            <CopyIcon data-icon="inline-start" />
            {msgCopied ? t(lang, "inviteCopiedGc") : t(lang, "copyInviteGc")}
          </Button>
          {showSkip ? (
            <Button
              size="lg"
              variant="ghost"
              className="w-full flex-1"
              onClick={() => {
                onOpenChange(false)
                onSkip?.()
              }}
            >
              {t(lang, "skipLog")}
            </Button>
          ) : null}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
