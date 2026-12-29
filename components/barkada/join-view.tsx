"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ClockIcon, CrownIcon, TriangleAlertIcon, UserRoundIcon } from "lucide-react"

import { appHeaderClassName } from "@/components/barkada/app-header"
import { PreferenceField } from "@/components/barkada/preference-field"
import { DesignIcon } from "@/components/design-system/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { FieldError } from "@/components/ui/field"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyBadge } from "@/components/ui/tally-badge"
import { TallyButton } from "@/components/ui/tally-button"
import { TripCodeBadge } from "@/components/ui/trip-code-badge"
import { gcashLast4, seatStatus } from "@/lib/claim"
import { isValidGcash, sanitizeGcash } from "@/lib/gcash"
import { t } from "@/lib/i18n"
import { normalizeJoinCode } from "@/lib/join-code"
import { fetchTripPreview, requestNewSeatRemote, type TripPreview } from "@/lib/supabase"
import { useBarkada, useBarkadaStore } from "@/lib/store"
import {
  AVATARS,
  activeMembers,
  memberName,
  viewerRemovedFromTrip,
  type Member,
  type SeatRequest,
  type Trip,
} from "@/lib/types"
import { cn } from "cn"

const QUICK_AVATARS = AVATARS.slice(0, 8)

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

function asTrip(preview: TripPreview): Trip {
  return {
    id: preview.id,
    joinCode: preview.joinCode,
    name: preview.name,
    treasurer: preview.treasurer,
    gcash: preview.gcash,
    open: preview.open,
    requireJoinApproval: !!preview.requireJoinApproval,
    roundTo: 0,
    members: Array.isArray(preview.members) ? preview.members : [],
    expenses: [],
    payments: [],
  }
}

function latestViewerRequest(trip: Trip | null, authUid: string): SeatRequest | null {
  if (!trip) return null
  return (
    (trip.seatRequests || [])
      .filter((request) => request.requesterUid === authUid && request.status !== "approved")
      .sort((a, b) => b.ts - a.ts)[0] ?? null
  )
}

/** The preview RPC returns the latest pending/rejected request; keep local removed fallback. */
function resolvePreviewRequest(
  previewRequest: SeatRequest | null | undefined,
  local: SeatRequest | null,
  viewerRemoved: boolean
): SeatRequest | null {
  if (previewRequest) return previewRequest
  if (!viewerRemoved || !local) return null
  if (local.status === "rejected" || local.status === "pending") {
    return { ...local, status: "rejected" }
  }
  return null
}

export function JoinView({
  code,
  seat,
  embedded,
}: {
  code: string
  seat?: string
  embedded?: boolean
}) {
  const router = useRouter()
  const store = useBarkada()
  const { lang, authUid, profile, lakads, onboarded } = store.state
  const joinCode = normalizeJoinCode(code)
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<string | "new" | "">("")
  const [adding, setAdding] = useState(false)
  const [showAll, setShowAll] = useState(!seat)
  const [recoverId, setRecoverId] = useState("")
  const [name, setName] = useState(profile.name)
  const [gcash, setGcash] = useState(profile.gcash)
  const [avatar, setAvatar] = useState(profile.avatar || "😎")
  const [pin, setPin] = useState("")
  const [busy, setBusy] = useState(false)
  const [viewerRemoved, setViewerRemoved] = useState(false)
  const [seatRequest, setSeatRequest] = useState<SeatRequest | null>(null)
  const [requestRejected, setRequestRejected] = useState(false)
  const hadPendingRequestRef = useRef(false)
  const [requesting, setRequesting] = useState(false)
  const [inAppBrowser, setInAppBrowser] = useState(false)

  useEffect(() => {
    setInAppBrowser(/FBAN|FBAV|Instagram/i.test(navigator.userAgent))
  }, [])

  const localTrip = useMemo(
    () => lakads.find((item) => item.joinCode === joinCode || normalizeJoinCode(item.joinCode) === joinCode) ?? null,
    [lakads, joinCode]
  )

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (localTrip) setTrip(localTrip)
      else {
        setTrip(null)
        setLoading(true)
      }
      const result = await fetchTripPreview(joinCode)
      if (cancelled) return
      if (result.ok) {
        const next = asTrip(result.preview)
        setTrip(next)
        const previewRemoved = !!result.preview.viewerRemoved
        setViewerRemoved(previewRemoved)
        const previewRequest = result.preview.viewerSeatRequest ?? null
        const localLatest =
          latestViewerRequest(localTrip, authUid) ??
          latestViewerRequest(
            useBarkadaStore.getState().state.lakads.find((item) => item.id === next.id) ?? null,
            authUid
          )
        const resolvedRequest = resolvePreviewRequest(
          previewRequest,
          localLatest,
          previewRemoved
        )
        if (resolvedRequest?.status === "pending") hadPendingRequestRef.current = true
        const wasRejected =
          resolvedRequest?.status === "rejected" ||
          (previewRemoved && hadPendingRequestRef.current && !resolvedRequest)
        setRequestRejected(wasRejected)
        if (wasRejected && !resolvedRequest) hadPendingRequestRef.current = false
        setSeatRequest(resolvedRequest)
        setError("")
        const activeViewerId =
          result.preview.viewerActiveMemberId ||
          next.members.find((member) => member.claimedByUid && member.claimedByUid === authUid)?.id
        if (activeViewerId) {
          if (useBarkadaStore.getState().state.lakads.some((item) => item.id === next.id)) {
            useBarkadaStore.getState().openTrip(next.id)
          }
          router.replace("/lakad/" + next.id)
          return
        }
      } else if (localTrip) {
        setTrip(localTrip)
        setViewerRemoved(viewerRemovedFromTrip(localTrip, authUid))
        const latestRequest =
          (localTrip.seatRequests || [])
            .filter(
              (request) =>
                request.requesterUid === authUid && request.status !== "approved"
            )
            .sort((a, b) => b.ts - a.ts)[0] ?? null
        setSeatRequest(latestRequest)
        setRequestRejected(latestRequest?.status === "rejected")
        if (latestRequest?.status === "pending") hadPendingRequestRef.current = true
        if (result.reason === "error" || result.reason === "offline") {
          setError(t(lang, result.reason === "offline" ? "joinOffline" : "joinLookupFail"))
        }
      } else if (result.reason === "error" || result.reason === "offline") {
        setError(t(lang, result.reason === "offline" ? "joinOffline" : "joinLookupFail"))
      } else {
        setError("")
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [joinCode, authUid, localTrip, router, lang])

  // If the treasurer resets a seat lock or claims a seat while this join page
  // is already open, keep the preview fresh so the other phone updates without
  // needing a manual reload.
  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      if (document.visibilityState !== "visible") return
      const result = await fetchTripPreview(joinCode)
      if (cancelled || !result.ok) return
      const next = asTrip(result.preview)
      setTrip(next)
      const previewRemoved = !!result.preview.viewerRemoved
      setViewerRemoved(previewRemoved)
      const previewRequest = result.preview.viewerSeatRequest ?? null
      const stored = useBarkadaStore.getState().state.lakads.find((item) => item.id === next.id) ?? null
      const resolvedRequest = resolvePreviewRequest(
        previewRequest,
        latestViewerRequest(stored, authUid),
        previewRemoved
      )
      if (resolvedRequest?.status === "pending") hadPendingRequestRef.current = true
      const wasRejected =
        resolvedRequest?.status === "rejected" ||
        (previewRemoved && hadPendingRequestRef.current && !resolvedRequest)
      setRequestRejected(wasRejected)
      if (wasRejected && !resolvedRequest) hadPendingRequestRef.current = false
      setSeatRequest(resolvedRequest)
      const activeViewerId =
        result.preview.viewerActiveMemberId ||
        next.members.find((member) => member.claimedByUid && member.claimedByUid === authUid)?.id
      if (activeViewerId) {
        useBarkadaStore.getState().openTrip(next.id)
        router.replace("/lakad/" + next.id)
        return
      }
      if (recoverId) {
        const target = next.members.find((member) => member.id === recoverId)
        if (target && !target.claimedByUid) {
          setRecoverId("")
          setSelected(target.id)
          setGcash(profile.gcash || target.gcash || "")
          setName(target.name)
        }
      }
    }
    const onVisible = () => {
      void refresh()
    }
    window.addEventListener("focus", onVisible)
    document.addEventListener("visibilitychange", onVisible)
    const timer = window.setInterval(onVisible, 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener("focus", onVisible)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [joinCode, authUid, router, recoverId, profile.gcash])

  const featured = useMemo(() => {
    if (!trip || !seat) return null
    const match = activeMembers(trip).find((member) => member.id === seat)
    if (!match || match.claimedByUid) return null
    return match
  }, [trip, seat])

  useEffect(() => {
    if (featured) {
      setSelected(featured.id)
      setAdding(false)
      setGcash(profile.gcash || featured.gcash || "")
      setName(featured.name)
    }
  }, [featured, profile.gcash])

  const member = selected && selected !== "new" ? trip?.members.find((item) => item.id === selected) : null
  const recoverMember = recoverId ? trip?.members.find((item) => item.id === recoverId) : null

  function pickSeat(id: string) {
    const found = trip?.members.find((item) => item.id === id)
    if (found && seatStatus(found, authUid) === "locked") {
      setRecoverId(id)
      setSelected("")
      setAdding(false)
      setPin("")
      setError("")
      return
    }
    setRecoverId("")
    setSelected(id)
    setAdding(false)
    setError("")
    setGcash(profile.gcash || found?.gcash || "")
    if (found) setName(found.name)
  }

  async function requestJoin() {
    if (!trip || !selected) return
    if (!isValidGcash(gcash)) {
      setError(t(lang, "badGcash"))
      return
    }
    setBusy(true)
    setError("")
    const result =
      selected === "new"
        ? await store.requestJoinSeat(trip, { name, gcash })
        : await store.requestJoinSeat(trip, { memberId: selected, gcash })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    hadPendingRequestRef.current = true
    setRequestRejected(false)
    setSeatRequest(result.request)
    setSelected("")
    setAdding(false)
    setRecoverId("")
  }

  async function claim(memberId: string | "new", recoveryPin = "") {
    if (!trip) {
      setError(t(lang, "obNeedClaim"))
      return
    }
    if (!isValidGcash(gcash)) {
      setError(t(lang, "badGcash"))
      return
    }
    setBusy(true)
    const found = memberId !== "new" ? trip.members.find((item) => item.id === memberId) : null
    const result = await store.claimSeat(trip, memberId, {
      name: memberId === "new" ? name : found?.name || name,
      gcash,
      pin: recoveryPin,
      avatar,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    router.replace("/lakad/" + (result.tripId || trip.id))
  }

  async function requestSeat() {
    if (!trip) return
    setRequesting(true)
    setError("")
    const result = await requestNewSeatRemote(trip.id)
    setRequesting(false)
    if (!result.ok) {
      if (result.reason !== "already-member") setError(t(lang, "seatRequestFailed"))
      return
    }
    hadPendingRequestRef.current = true
    setRequestRejected(false)
    setSeatRequest(result.request)
  }

  const approvalMode = !!trip?.requireJoinApproval
  const joinRequest = seatRequest?.kind === "join" ? seatRequest : null
  const joinPending = joinRequest?.status === "pending"
  const joinDeclined = approvalMode && joinRequest?.status === "rejected"
  const removedView = viewerRemoved || (!joinRequest && (!!seatRequest || requestRejected))
  const requestPending = seatRequest?.status === "pending" && !joinRequest
  const requestDeclined = requestRejected || (seatRequest?.status === "rejected" && !joinRequest)
  const gridMembers = trip ? (showAll || !featured ? activeMembers(trip) : []) : []

  const seatName = adding ? name.trim() : member?.name || ""

  return (
    <div className={`flex w-full flex-col bg-surface ${embedded ? "min-h-0 flex-1" : "min-h-dvh"}`}>
      {embedded ? null : (
        <header className={cn(appHeaderClassName, "bg-transparent")}>
          <IconButton
            icon="back"
            aria-label={t(lang, "back")}
            onClick={() => router.push(onboarded ? "/" : "/onboarding")}
          />
          <div className="min-w-0 flex-1 text-center">
            <p className="text-xs font-semibold text-text-subtitle">{t(lang, "joinCodeLabel")}</p>
            <TripCodeBadge
              variant="dark"
              text={joinCode}
              icon={<DesignIcon name="link" size={16} />}
              className="justify-center"
            />
          </div>
          <span className="size-10 shrink-0" aria-hidden />
        </header>
      )}

      <main className={`flex flex-1 flex-col gap-5 overflow-y-auto ${embedded ? "px-0 py-1" : "px-2 py-5"} ${selected ? "pb-40" : ""}`}>
        {inAppBrowser ? (
          <Alert className="border-transparent bg-alert-warning text-alert-warning-foreground">
            <TriangleAlertIcon />
            <AlertDescription className="text-alert-warning-foreground">{t(lang, "messengerBanner")}</AlertDescription>
          </Alert>
        ) : null}
        {loading ? <p className="px-2 text-sm text-muted-foreground">{t(lang, "joinLoading")}</p> : null}

        {!loading && !trip && !error ? (
          <p className="px-2 text-sm text-muted-foreground">{t(lang, "joinMissing")}</p>
        ) : null}

        {trip ? (
          <>
            <div className="px-2">
              <p className="text-xs font-semibold text-text-subtitle">
                {t(lang, "treas")}: {memberName(trip, trip.treasurer)}
                {trip.open ? " · " + t(lang, "openModeOn") : ""}
              </p>
              <h1 className="font-heading text-3xl font-bold text-text-heading wrap-break-word">{trip.name}</h1>
            </div>

            {!removedView && joinDeclined ? (
              <div className="px-2">
                <Alert className="border-transparent bg-alert-warning text-alert-warning-foreground">
                  <TriangleAlertIcon />
                  <AlertDescription className="text-alert-warning-foreground">
                    {t(lang, "joinRequestDeclined")}
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}

            {removedView ? (
              <div className="flex flex-col gap-3 px-2">
                <Alert className="border-transparent bg-alert-warning text-alert-warning-foreground">
                  <TriangleAlertIcon />
                  <AlertDescription className="flex flex-col gap-1 text-alert-warning-foreground">
                    <span className="font-semibold">{t(lang, "removedFromTripTitle")}</span>
                    <span>{t(lang, "removedFromTripBody").replace("{trip}", trip.name)}</span>
                  </AlertDescription>
                </Alert>
                {requestPending ? (
                  <p className="text-sm text-muted-foreground">{t(lang, "seatRequestPending")}</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {requestDeclined ? (
                      <p className="text-sm font-medium text-alert-warning-foreground">
                        {t(lang, "seatRequestRejected").replace(
                          "{name}",
                          profile.name || t(lang, "you")
                        )}
                      </p>
                    ) : null}
                    <TallyButton
                      type="button"
                      size="lg"
                      className="w-full"
                      disabled={requesting}
                      onClick={() => void requestSeat()}
                    >
                      {requesting ? t(lang, "seatRequestSending") : t(lang, "requestNewSeat")}
                    </TallyButton>
                  </div>
                )}
              </div>
            ) : joinPending ? (
              <div className="px-2">
                <Alert className="border-transparent bg-alert-success text-alert-success-foreground">
                  <ClockIcon />
                  <AlertDescription className="flex flex-col gap-1 text-alert-success-foreground">
                    <span className="font-semibold">{t(lang, "joinRequestPending")}</span>
                    <span>{t(lang, "joinRequestPendingBody").replace("{trip}", trip.name)}</span>
                  </AlertDescription>
                </Alert>
              </div>
            ) : featured && !showAll ? (
              <div className="flex flex-col gap-3">
                <p className="px-2 text-base wrap-break-word">
                  {t(lang, "heySeat").replace("{name}", featured.name).replace("{trip}", trip.name)}
                </p>
                <SeatCard
                  member={featured}
                  treasurer={featured.id === trip.treasurer}
                  status={seatStatus(featured, authUid)}
                  selected={selected === featured.id}
                  onSelect={() => pickSeat(featured.id)}
                  claimedLabel={t(lang, "taken")}
                  treasLabel={t(lang, "treas")}
                />
                <TallyButton type="button" variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
                  {t(lang, "notMe").replace("{name}", featured.name)}
                </TallyButton>
              </div>
            ) : (
              <>
                <div className="px-2">
                  <h2 className="font-heading text-lg font-semibold text-text-heading">{t(lang, "sinoKa")}</h2>
                  <p className="text-sm text-muted-foreground">{t(lang, "obClaimHint")}</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {gridMembers.map((item) => (
                    <SeatCard
                      key={item.id}
                      member={item}
                      treasurer={item.id === trip.treasurer}
                      status={seatStatus(item, authUid)}
                      selected={selected === item.id}
                      onSelect={() => pickSeat(item.id)}
                      claimedLabel={t(lang, "taken")}
                      treasLabel={t(lang, "treas")}
                    />
                  ))}
                  {trip.open ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRecoverId("")
                        setSelected("new")
                        setAdding(true)
                        setError("")
                        setGcash(profile.gcash)
                      }}
                      className={`flex min-h-14 flex-col items-start justify-center gap-1 rounded-3xl border px-3 py-3 text-left ${
                        selected === "new"
                          ? "border-alert-success-border bg-alert-success text-alert-success-foreground"
                          : "border-transparent bg-card"
                      }`}
                    >
                      <DesignIcon name="plus" className="size-4" />
                      <span className="text-sm font-semibold">{t(lang, "addSelf")}</span>
                    </button>
                  ) : null}
                </div>
              </>
            )}

            {recoverMember && !removedView ? (
              <div className="flex flex-col gap-2">
                <p className="px-2 text-sm text-muted-foreground">
                  {t(lang, "takenHint").replace("{name}", memberName(trip, trip.treasurer))}
                </p>
                <PreferenceField
                  label={t(lang, gcashLast4(recoverMember.gcash) ? "pinAskGcash" : "pinAsk")}
                >
                  <Input
                    id="join-pin"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="done"
                    className={cn(fieldInputClass, "font-mono")}
                    maxLength={4}
                    value={pin}
                    placeholder={t(lang, "claimPinPh")}
                    onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  />
                </PreferenceField>
                <TallyButton
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={busy || pin.length !== 4}
                  onClick={() => void claim(recoverMember.id, pin)}
                >
                  {t(lang, "claimAs").replace("{name}", recoverMember.name)}
                </TallyButton>
              </div>
            ) : null}
          </>
        ) : null}

        {error ? <FieldError className="px-2 text-alert-error-foreground">{error}</FieldError> : null}
      </main>
      {trip && selected && !recoverId && !removedView && !joinPending ? (
        <footer
          className={`flex flex-col gap-2 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] ${embedded ? "px-0" : "px-2"}`}
        >
          <p className="px-2 text-sm wrap-break-word">
            {t(lang, "obWelcomeSeat").replace("{name}", seatName || "…")}
          </p>
          {adding ? (
            <PreferenceField label={t(lang, "obNick")}>
              <Input
                id="join-name"
                enterKeyHint="next"
                value={name}
                maxLength={24}
                onChange={(event) => setName(event.target.value)}
                className={fieldInputClass}
              />
            </PreferenceField>
          ) : null}
          <PreferenceField label={t(lang, "obAvatar")} className="overflow-visible">
            <div className="no-scrollbar -mx-1 min-w-0 overflow-x-auto overscroll-x-contain snap-x py-1">
              <div className="flex w-max gap-2">
                {QUICK_AVATARS.map((item) => (
                  <SelectChip
                    key={item}
                    text={item}
                    selected={avatar === item}
                    onClick={() => setAvatar(item)}
                    className="snap-start"
                  />
                ))}
              </div>
            </div>
          </PreferenceField>
          <PreferenceField
            label={t(lang, "claimGcash")}
            footer={<p className="text-sm text-muted-foreground">{t(lang, "claimGcashHint")}</p>}
          >
            <Input
              id="join-gcash"
              type="tel"
              inputMode="tel"
              enterKeyHint="done"
              className={cn(fieldInputClass, "font-mono")}
              maxLength={16}
              value={gcash}
              placeholder="09XX XXX XXXX"
              onChange={(event) => setGcash(sanitizeGcash(event.target.value))}
            />
          </PreferenceField>
          <TallyButton
            type="button"
            size="lg"
            className="mt-1 w-full"
            disabled={busy || requesting || (adding && !name.trim())}
            onClick={() => void (approvalMode ? requestJoin() : claim(selected))}
          >
            {busy
              ? approvalMode
                ? t(lang, "joinRequestSending")
                : t(lang, "loading")
              : approvalMode
                ? t(lang, "joinRequestButton")
                : embedded || !onboarded
                  ? t(lang, "obPasok")
                  : t(lang, "claimAs").replace("{name}", seatName || "…")}
          </TallyButton>
        </footer>
      ) : null}
    </div>
  )
}

function SeatCard({
  member,
  treasurer,
  status,
  selected,
  onSelect,
  claimedLabel,
  treasLabel,
}: {
  member: Member
  treasurer: boolean
  status: "free" | "mine" | "locked"
  selected: boolean
  onSelect: () => void
  claimedLabel: string
  treasLabel: string
}) {
  const locked = status === "locked"
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex min-h-14 flex-col items-start justify-between gap-1 rounded-3xl border px-3 py-3 text-left ${
        locked ? "opacity-60" : ""
      } ${
        selected
          ? "border-alert-success-border bg-alert-success text-alert-success-foreground"
          : "border-transparent bg-card"
      }`}
    >
      <span className="flex items-center gap-1 text-sm font-semibold">
        {locked ? (
          <DesignIcon name="memberAccessLock" className="size-3.5" />
        ) : selected ? (
          <DesignIcon name="check" className="size-3.5" />
        ) : treasurer ? (
          <CrownIcon className="size-3.5" />
        ) : (
          <UserRoundIcon className="size-3.5" />
        )}
        {member.name}
      </span>
      {locked ? (
        <TallyBadge variant="neutral">{claimedLabel}</TallyBadge>
      ) : treasurer ? (
        <TallyBadge variant="success">{treasLabel}</TallyBadge>
      ) : null}
    </button>
  )
}
