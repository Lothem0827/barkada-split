"use client"

import { useEffect, useRef, useState } from "react"
import { UserPlusIcon } from "lucide-react"

import { FriendRow } from "@/components/barkada/friend-row"
import { MembershipSummaryBanner } from "@/components/barkada/membership-summary-banner"
import { RestoreSeatSheet } from "@/components/barkada/restore-seat-sheet"
import { MemberSheet } from "@/components/barkada/sheets"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { avatarToneAt } from "@/lib/avatar-tones"
import { fmtDate, memberCanRemove } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { memberExpenseCount } from "@/lib/member-restore"
import { titleCaseName } from "@/lib/member-names"
import { isSeedTripId } from "@/lib/merge-trip"
import { useBarkada } from "@/lib/store"
import { activeMembers, initial, isRemovedViewer, type Lang, type Member } from "@/lib/types"

const SEEN_KEY = "barkada-seen-activity"
const seenListeners = new Set<() => void>()

function readSeen(): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(SEEN_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeSeen(map: Record<string, number>) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(SEEN_KEY, JSON.stringify(map))
}

export function lastSeenOf(tripId: string) {
  return readSeen()[tripId] ?? 0
}

export function peekLastSeen(tripId: string, now = Date.now()) {
  const map = readSeen()
  if (map[tripId] != null) return map[tripId]
  if (typeof window === "undefined") return now
  writeSeen({ ...map, [tripId]: now })
  return now
}

export function markActivitySeen(tripId: string, ts: number) {
  const map = readSeen()
  if ((map[tripId] ?? 0) >= ts) {
    seenListeners.forEach((fn) => fn())
    return
  }
  writeSeen({ ...map, [tripId]: ts })
  seenListeners.forEach((fn) => fn())
}

export function useLastSeenActivity(tripId: string | null) {
  const [seen, setSeen] = useState(() => (tripId ? peekLastSeen(tripId) : 0))
  useEffect(() => {
    const sync = () => setSeen(tripId ? peekLastSeen(tripId) : 0)
    sync()
    seenListeners.add(sync)
    return () => {
      seenListeners.delete(sync)
    }
  }, [tripId])
  return seen
}

export function BarkadaView({
  onResetLock,
  onInvite,
}: {
  onResetLock: (id: string, name: string) => void
  onInvite: (memberId?: string) => void
}) {
  const {
    state,
    trip,
    treasurer,
    removeMember,
    approveSeatRequest,
    rejectSeatRequest,
    approveJoinRequest,
    rejectJoinRequest,
  } = useBarkada()
  const { lang, as } = state
  const [friendOpen, setFriendOpen] = useState(false)
  const [friendId, setFriendId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [hiddenId, setHiddenId] = useState<string | null>(null)
  const [seatSheet, setSeatSheet] = useState<{
    memberId: string
    mode: "restore" | "merge"
  } | null>(null)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  const pendingRemove = useRef<{ id: string; timer: number } | null>(null)

  useEffect(() => {
    return () => {
      const pending = pendingRemove.current
      if (!pending) return
      window.clearTimeout(pending.timer)
      removeMember(pending.id)
      pendingRemove.current = null
    }
  }, [removeMember])

  if (!trip) return null
  const live = trip
  const readOnly = isRemovedViewer(state, live)
  const canManage = treasurer && !readOnly
  const roster = activeMembers(live).filter((member) => member.id !== hiddenId)
  const liveInvite = !isSeedTripId(live.id) && !readOnly
  const joined = roster.filter((member) => member.claimedByUid).length
  const waiting = roster.length - joined
  const pendingSeatRequests = canManage
    ? (live.seatRequests || []).filter(
        (request) =>
          request.status === "pending" &&
          !roster.some((member) => member.claimedByUid === request.requesterUid)
      )
    : []
  const hasPendingJoin = pendingSeatRequests.some((request) => request.kind === "join")
  const mergedAway = live.mergedMemberIds || {}
  const removedSeats = canManage
    ? live.members
        .filter((member) => !!member.leftAt && !mergedAway[member.id])
        .slice()
        .sort((a, b) => (b.leftAt || 0) - (a.leftAt || 0))
    : []

  function notify(message: string, timeout = 1800) {
    toast.add({ title: message, timeout })
  }

  function createSeatForRequest(requestId: string) {
    const result = approveSeatRequest(requestId)
    notify(result.message, result.ok ? 1800 : 3200)
  }

  function rejectRequest(requestId: string) {
    const result = rejectSeatRequest(requestId)
    notify(result.message, result.ok ? 1800 : 3200)
  }

  async function resolveJoin(requestId: string, action: "approve" | "reject") {
    setResolvingId(requestId)
    const result =
      action === "approve"
        ? await approveJoinRequest(requestId, live.id)
        : await rejectJoinRequest(requestId, live.id)
    setResolvingId(null)
    notify(result.message, result.ok ? 1800 : 3200)
  }

  function openFriend(id: string | null) {
    if (readOnly) return
    setFriendId(id)
    setFriendOpen(true)
  }

  function queueRemove(id: string) {
    if (!memberCanRemove(live, id)) {
      notify(t(lang, "cannotRemove"), 3200)
      return
    }
    const prev = pendingRemove.current
    if (prev) {
      window.clearTimeout(prev.timer)
      removeMember(prev.id)
    }
    setHiddenId(id)
    const timer = window.setTimeout(() => {
      removeMember(id)
      pendingRemove.current = null
      setHiddenId(null)
    }, 5000)
    pendingRemove.current = { id, timer }
    toast.add({
      title: t(lang, "removedMember").replace("{name}", live.members.find((item) => item.id === id)?.name || ""),
      timeout: 5000,
      actionProps: {
        children: t(lang, "undoDelete"),
        onClick: () => {
          if (pendingRemove.current?.timer) window.clearTimeout(pendingRemove.current.timer)
          pendingRemove.current = null
          setHiddenId(null)
        },
      },
    })
  }

  return (
    <div className="flex flex-col items-stretch gap-8 pt-4">
      <MembershipSummaryBanner
        joinCode={live.joinCode}
        joined={joined}
        waiting={waiting}
        lang={lang}
        showInvite={liveInvite}
        onInvite={() => onInvite()}
      />

      {pendingSeatRequests.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="px-2 font-heading text-lg font-bold text-foreground">
            {t(lang, hasPendingJoin ? "joinRequestsTitle" : "seatRequestsTitle")}
          </h2>
          <div className="flex flex-col gap-2 px-2">
            {pendingSeatRequests.map((request) => {
              const displayName = titleCaseName(request.name)
              const isJoin = request.kind === "join"
              const busy = resolvingId === request.id
              const canRestoreOld =
                !isJoin &&
                live.members.some(
                  (member) => member.id === request.removedMemberId && !!member.leftAt
                )
              return (
                <Card key={request.id} size="sm">
                  <CardContent className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">{displayName}</p>
                      <p className="text-sm text-muted-foreground">
                        {isJoin
                          ? t(
                              lang,
                              request.memberId
                                ? "joinRequestExistingSeatHint"
                                : "joinRequestNewMemberHint"
                            ).replace("{name}", displayName)
                          : t(lang, "seatRequestHint").replace("{name}", displayName)}
                      </p>
                      {isJoin ? (
                        <p className="text-sm text-muted-foreground">
                          {request.gcash
                            ? t(lang, "joinRequestGcashLine").replace("{number}", request.gcash)
                            : t(lang, "noGcashMember")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-2">
                      {isJoin ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => void resolveJoin(request.id, "approve")}
                          >
                            {t(lang, "approveJoinRequest")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void resolveJoin(request.id, "reject")}
                          >
                            {t(lang, "rejectSeatRequest")}
                          </Button>
                        </>
                      ) : (
                        <>
                          {canRestoreOld ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() =>
                                setSeatSheet({
                                  memberId: request.removedMemberId || "",
                                  mode: "restore",
                                })
                              }
                            >
                              {t(lang, "restoreOldSeat")}
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant={canRestoreOld ? "outline" : "default"}
                            onClick={() => createSeatForRequest(request.id)}
                          >
                            {t(lang, "createNewSeat")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => rejectRequest(request.id)}
                          >
                            {t(lang, "rejectSeatRequest")}
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3 px-2">
          <h2 className="min-w-0 flex-1 font-heading text-lg font-bold text-foreground">
            {t(lang, "friendsCount").replace("{n}", String(roster.length))}
          </h2>
          {canManage ? (
            <Button
              type="button"
              variant="brandLink"
              className="h-auto shrink-0 gap-1.5 p-0"
              onClick={() => openFriend(null)}
            >
              <UserPlusIcon className="size-4.5" />
              {t(lang, "addToRoster")}
            </Button>
          ) : null}
        </div>

        <div className="flex flex-col gap-4 px-2">
          {roster.map((member, index) => {
            const claimed = !!member.claimedByUid
            const canEdit = !readOnly && (treasurer || member.id === as)
            const canRemove = !readOnly && treasurer && member.id !== live.treasurer
            const displayName = titleCaseName(member.name)
            return (
              <div key={member.id} className="contents">
                {index > 0 ? <Separator /> : null}
                <FriendRow
                  name={displayName}
                  initial={initial(displayName)}
                  toneClass={avatarToneAt(index)}
                  isTreasurer={member.id === live.treasurer}
                  status={claimed ? "joined" : "unclaimed"}
                  showLock={claimed && !readOnly}
                  showInvite={!claimed && liveInvite}
                  showMenu={canEdit || canRemove}
                  lang={lang}
                  onInvite={() => onInvite(member.id)}
                  onMenu={() => setMenuId(member.id)}
                  onLock={
                    canManage && claimed
                      ? () => onResetLock(member.id, displayName)
                      : undefined
                  }
                />
              </div>
            )
          })}
        </div>
      </section>

      {removedSeats.length ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 px-2">
            <h2 className="font-heading text-lg font-bold text-foreground">
              {`${t(lang, "removedSeatsTitle")} (${removedSeats.length})`}
            </h2>
            <p className="text-sm font-medium text-muted-foreground">
              {t(lang, "removedSeatsHint")}
            </p>
          </div>
          <div className="flex flex-col gap-2 px-2">
            {removedSeats.map((member) => (
              <Card key={member.id} size="sm">
                <CardContent className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">
                      {titleCaseName(member.name)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t(lang, "removedAt").replace(
                        "{date}",
                        member.leftAt ? fmtDate(member.leftAt) : ""
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t(lang, "oldExpensesCount").replace(
                        "{n}",
                        String(memberExpenseCount(live, member.id))
                      )}
                      {" · "}
                      {member.claimedByUid ? t(lang, "linkedAccount") : t(lang, "unclaimed")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="shrink-0"
                    onClick={() =>
                      setSeatSheet({ memberId: member.id, mode: "restore" })
                    }
                  >
                    {t(lang, "putBackOnSeat")}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <MemberSheet open={friendOpen} memberId={friendId} onOpenChange={setFriendOpen} />
      {seatSheet ? (
        <RestoreSeatSheet
          key={seatSheet.mode + ":" + seatSheet.memberId}
          open
          oldMemberId={seatSheet.memberId}
          mode={seatSheet.mode}
          trip={live}
          viewerId={as}
          onOpenChange={(next) => {
            if (!next) setSeatSheet(null)
          }}
        />
      ) : null}
      <FriendActionsSheet
        member={live.members.find((member) => member.id === menuId) ?? null}
        canEdit={!readOnly && !!menuId && (treasurer || menuId === as)}
        canMerge={!readOnly && !!menuId && treasurer}
        canRemove={!readOnly && !!menuId && treasurer && menuId !== live.treasurer}
        lang={lang}
        onOpenChange={(next) => {
          if (!next) setMenuId(null)
        }}
        onEdit={(id) => {
          setMenuId(null)
          openFriend(id)
        }}
        onMerge={(id) => {
          setMenuId(null)
          setSeatSheet({ memberId: id, mode: "merge" })
        }}
        onRemove={(id) => {
          setMenuId(null)
          queueRemove(id)
        }}
      />
    </div>
  )
}

function FriendActionsSheet({
  member,
  canEdit,
  canMerge,
  canRemove,
  lang,
  onOpenChange,
  onEdit,
  onMerge,
  onRemove,
}: {
  member: Member | null
  canEdit: boolean
  canMerge: boolean
  canRemove: boolean
  lang: Lang
  onOpenChange: (open: boolean) => void
  onEdit: (id: string) => void
  onMerge: (id: string) => void
  onRemove: (id: string) => void
}) {
  return (
    <Drawer open={!!member} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto h-fit">
        <DrawerHeader>
          <DrawerTitle>{member ? titleCaseName(member.name) : ""}</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-col gap-2 px-4 py-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          {member && canEdit ? (
            <Button size="cta" variant="outline" onClick={() => onEdit(member.id)}>
              {t(lang, "edit")}
            </Button>
          ) : null}
          {member && canMerge ? (
            <Button size="cta" variant="outline" onClick={() => onMerge(member.id)}>
              {t(lang, "mergeDuplicateSeat")}
            </Button>
          ) : null}
          {member && canRemove ? (
            <Button size="cta" variant="destructive" onClick={() => onRemove(member.id)}>
              {t(lang, "removeMember")}
            </Button>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
