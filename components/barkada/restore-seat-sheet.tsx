"use client"

import { useRef, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { toast } from "@/components/ui/toast"
import { t } from "@/lib/i18n"
import {
  buildSeatRestorePlan,
  memberExpenseCount,
  seatRestoreErrorMessage,
  suggestedRestoreSourceId,
} from "@/lib/member-restore"
import { titleCaseName } from "@/lib/member-names"
import { useBarkada } from "@/lib/store"
import { activeMembers, type Trip } from "@/lib/types"
import { cn } from "@/lib/utils"

export function RestoreSeatSheet({
  open,
  oldMemberId,
  mode,
  trip,
  viewerId,
  onOpenChange,
}: {
  open: boolean
  oldMemberId: string
  mode: "restore" | "merge"
  trip: Trip
  viewerId: string
  onOpenChange: (open: boolean) => void
}) {
  const merging = mode === "merge"
  const { state, restoreMemberSeat } = useBarkada()
  const { lang } = state
  const suggestedId = suggestedRestoreSourceId(trip, oldMemberId)
  const [sourceId, setSourceId] = useState(() => suggestedId || "")
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  const oldMember =
    trip.members.find((member) => member.id === oldMemberId) ?? null
  if (!oldMember) return null
  const oldName = titleCaseName(oldMember.name)
  const candidates = activeMembers(trip)
    .filter((member) => member.id !== oldMemberId)
    .sort((a, b) => (a.id === suggestedId ? -1 : b.id === suggestedId ? 1 : 0))
  const checked = buildSeatRestorePlan(
    trip,
    oldMemberId,
    sourceId || null,
    viewerId,
    merging ? { allowActiveTarget: true } : undefined
  )
  const plan = checked.ok ? checked.plan : null
  const error = checked.ok
    ? ""
    : seatRestoreErrorMessage(lang, checked, oldName)

  let accountLine = t(lang, "restoreAccountUnclaimed")
  if (plan?.keepUid) {
    if (plan.adoptedSourceUid) accountLine = t(lang, "restoreAccountAdopt")
    else if (plan.retireSourceUid)
      accountLine = t(lang, "restoreAccountOldKeeps")
    else accountLine = t(lang, "restoreAccountSame")
  }

  function submit() {
    if (!plan || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    const result = restoreMemberSeat(
      oldMemberId,
      sourceId || undefined,
      undefined,
      merging
    )
    toast.add({ title: result.message, timeout: 2400 })
    if (result.ok) onOpenChange(false)
    busyRef.current = false
    setBusy(false)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      swipeDirection="down"
      showSwipeHandle
    >
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <DrawerTitle>
            {t(lang, merging ? "mergeSeatTitle" : "restoreSeatTitle").replace(
              "{name}",
              oldName
            )}
          </DrawerTitle>
          <DrawerDescription>
            {t(lang, merging ? "mergeSeatBody" : "restoreSeatBody")}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-1.5 rounded-2xl bg-muted p-4">
            <p className="font-heading text-lg font-bold text-foreground">
              {oldName}
            </p>
            <p className="text-sm font-medium text-muted-foreground">
              {t(lang, "oldExpensesCount").replace(
                "{n}",
                String(memberExpenseCount(trip, oldMember.id))
              )}
              {" · "}
              {oldMember.claimedByUid
                ? t(lang, "linkedAccount")
                : t(lang, "unclaimed")}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t(lang, merging ? "mergeSeatPickTitle" : "restoreMergeTitle")}
            </p>
            {!merging ? (
              <button
                type="button"
                aria-pressed={sourceId === ""}
                onClick={() => setSourceId("")}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left text-sm font-semibold transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  sourceId === ""
                    ? "border-brand bg-brand/5 text-foreground"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                <span>{t(lang, "restoreMergeNone")}</span>
              </button>
            ) : null}
            {candidates.map((member) => {
              const name = titleCaseName(member.name)
              const selected = sourceId === member.id
              return (
                <button
                  key={member.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSourceId(member.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected
                      ? "border-brand bg-brand/5 text-foreground"
                      : "border-border bg-card text-muted-foreground"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {t(lang, "restoreMergeCandidate")
                        .replace("{name}", name)
                        .replace(
                          "{n}",
                          String(memberExpenseCount(trip, member.id))
                        )}
                    </span>
                  </span>
                  {member.id === suggestedId ? (
                    <Badge variant="secondary" className="shrink-0">
                      {t(lang, "restoreMergeSuggested")}
                    </Badge>
                  ) : null}
                </button>
              )
            })}
          </div>

          {plan ? (
            <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-background/70 p-4 text-sm">
              <p className="font-semibold text-foreground">
                {t(lang, "restorePreviewOld").replace(
                  "{n}",
                  String(plan.oldExpenseCount)
                )}
              </p>
              {plan.sourceMember ? (
                <p className="font-medium text-muted-foreground">
                  {t(lang, "restorePreviewMoved")
                    .replace("{expenses}", String(plan.movedExpenseCount))
                    .replace("{payments}", String(plan.movedPaymentCount))}
                </p>
              ) : null}
              <p className="font-medium text-muted-foreground">{accountLine}</p>
              {!plan.sourceMember && candidates.length > 0 ? (
                <p className="font-semibold text-destructive">
                  {t(lang, "restoreNoMergeWarning")}
                </p>
              ) : null}
            </div>
          ) : (
            <p
              role="alert"
              className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <DrawerFooter>
          <Button
            type="button"
            size="cta"
            disabled={busy || !plan}
            onClick={submit}
          >
            {merging
              ? t(lang, "mergeSeatAction")
              : sourceId
                ? t(lang, "restoreAndMergeSeat")
                : t(lang, "restoreOldSeat")}
          </Button>
          <Button
            type="button"
            size="cta"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t(lang, "cancel")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
