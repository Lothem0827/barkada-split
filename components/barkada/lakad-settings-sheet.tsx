"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CrownIcon,
  ImageIcon,
  SettingsIcon,
  SirenIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { ArmButton } from "@/components/barkada/arm-button"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { toast } from "@/components/ui/toast"
import { canMemberLeaveTrip, getTripDeleteStatus, peso } from "@/lib/calc"
import { compressImage, getTripCoverPhoto } from "@/lib/image-utils"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { activeMembers, emergencyLogOf, type EmergencyAction, type Lang, type RoundTo } from "@/lib/types"

export function LakadSettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const coverInputRef = useRef<HTMLInputElement>(null)
  const {
    state,
    trip,
    treasurer,
    renameTrip,
    setTripPhotos,
    setOpen,
    setRoundTo,
    setTab,
    handoff,
    emergencyTakeover,
    deleteTrip,
    hideTripFromHome,
  } = useBarkada()
  const { lang, as } = state
  const [lakadName, setLakadName] = useState("")
  const [pendingHandoffId, setPendingHandoffId] = useState("")
  const [takeoverOpen, setTakeoverOpen] = useState(false)
  const [takeoverId, setTakeoverId] = useState("")
  const [takeoverReason, setTakeoverReason] = useState("")
  const [takeoverError, setTakeoverError] = useState("")
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [confirmingLeave, setConfirmingLeave] = useState(false)
  const [coverBusy, setCoverBusy] = useState(false)

  useEffect(() => {
    if (!open) {
      setPendingHandoffId("")
      setTakeoverOpen(false)
      setTakeoverReason("")
      setTakeoverError("")
      setConfirmingDelete(false)
      setConfirmingLeave(false)
      return
    }
    if (trip) setLakadName(trip.name)
  }, [open, trip])

  if (!trip) return null
  const live = trip
  const roster = activeMembers(live)
  const others = roster.filter((member) => member.id !== live.treasurer)
  const pending = others.find((member) => member.id === pendingHandoffId) ?? null
  const treasName = roster.find((member) => member.id === live.treasurer)?.name || "?"
  const emergencyLog = emergencyLogOf(live)
  const takeoverCandidates = roster.filter((member) => member.id !== live.treasurer)
  const selectedTakeover =
    takeoverCandidates.some((member) => member.id === takeoverId) ? takeoverId : takeoverCandidates[0]?.id || ""
  const deleteStatus = getTripDeleteStatus(live)
  const leaveStatus = canMemberLeaveTrip(live, as)
  const coverUrl = getTripCoverPhoto(live)
  const memoryThumbs = live.expenses
    .filter(
      (expense) =>
        expense.status === "approved" && !!expense.photoUrl && expense.photoType !== "receipt"
    )
    .map((expense) => expense.photoUrl as string)
  const uniqueMemories = [...new Set(memoryThumbs)]
  const coverStatus = live.coverPhotoUrl
    ? t(lang, "tripCoverCustom")
    : coverUrl
      ? t(lang, "tripCoverAuto")
      : t(lang, "tripCoverNone")

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  function commitName() {
    if (lakadName.trim() === live.name) return
    const result = renameTrip(lakadName)
    if (!result.ok) {
      setLakadName(live.name)
      notify(result.message)
      return
    }
    notify(result.message)
  }

  async function pickCover(file: File | undefined) {
    if (!file) return
    setCoverBusy(true)
    try {
      const url = await compressImage(file, 960, 0.75)
      const result = setTripPhotos({ coverPhotoUrl: url })
      notify(result.ok ? t(lang, "tripCoverUpdated") : result.message)
    } catch {
      notify(t(lang, "photoFailed"))
    } finally {
      setCoverBusy(false)
    }
  }

  function pinCover(url: string) {
    const result = setTripPhotos({ coverPhotoUrl: url })
    notify(result.ok ? t(lang, "tripCoverUpdated") : result.message)
  }

  function resetCover() {
    const result = setTripPhotos({ coverPhotoUrl: null })
    notify(result.ok ? t(lang, "tripCoverReverted") : result.message)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <div className="flex items-start justify-between gap-2 text-left">
            <DrawerTitle className="flex items-start gap-2 wrap-break-word pr-2">
              <SettingsIcon className="mt-0.5 size-4 shrink-0" />
              <span>{t(lang, "lakadSettings").replace("{name}", live.name)}</span>
            </DrawerTitle>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label={t(lang, "done")}
              onClick={() => onOpenChange(false)}
            >
              <XIcon />
            </Button>
          </div>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <section className="flex flex-col gap-2">
            <label htmlFor="t-lakad-name" className="text-sm text-muted-foreground">
              {t(lang, "tripName")}
            </label>
            <div className="overflow-hidden rounded-2xl bg-muted">
              <div className="px-4 py-3">
                <Input
                  id="t-lakad-name"
                  maxLength={80}
                  value={lakadName}
                  onChange={(event) => setLakadName(event.target.value)}
                  onBlur={commitName}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      commitName()
                    }
                  }}
                />
              </div>
              <button
                type="button"
                className="w-full border-t border-border/60 px-4 py-3 text-left text-sm text-muted-foreground"
                onClick={() => {
                  onOpenChange(false)
                  setTab("barkada")
                }}
              >
                {t(lang, "goToRoster")}
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">{t(lang, "tripCover")}</p>
            <div className="rounded-2xl bg-muted px-4 py-3">
              <div className="flex items-start gap-3">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt=""
                    className="size-16 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-background text-muted-foreground">
                    <ImageIcon className="size-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug">{coverStatus}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="btn-soft min-h-[40px] text-xs"
                      disabled={coverBusy}
                      onClick={() => coverInputRef.current?.click()}
                    >
                      <ImageIcon data-icon="inline-start" />
                      {t(lang, "tripCoverUpload")}
                    </Button>
                    {live.coverPhotoUrl ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[40px] text-xs text-destructive"
                        onClick={resetCover}
                      >
                        {t(lang, "tripCoverReset")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
              {uniqueMemories.length >= 2 ? (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {uniqueMemories.map((url) => (
                    <button
                      key={url}
                      type="button"
                      className={`size-11 shrink-0 overflow-hidden rounded-lg border ${
                        live.coverPhotoUrl === url ? "border-primary ring-2 ring-primary/30" : "border-border"
                      }`}
                      onClick={() => pinCover(url)}
                      aria-label={t(lang, "tripCoverSet")}
                    >
                      <img src={url} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  void pickCover(event.target.files?.[0])
                  event.target.value = ""
                }}
              />
            </div>
          </section>

          {treasurer ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t(lang, "approvalSection")}</p>
              <div className="rounded-2xl bg-muted px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{t(lang, "openModeOn")}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(lang, live.open ? "openOn" : "openOff")}
                    </p>
                  </div>
                  <Switch
                    checked={live.open}
                    onCheckedChange={(checked) => {
                      const result = setOpen(checked)
                      notify(result.message)
                    }}
                  />
                </div>
              </div>
            </section>
          ) : null}

          {treasurer ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t(lang, "barya")}</p>
              <div className="rounded-2xl bg-muted px-4 py-3">
                <ToggleGroup
                  variant="outline"
                  spacing={1}
                  className="flex-wrap"
                  value={[String(live.roundTo || 0)]}
                  onValueChange={(next) => {
                    const picked = next[next.length - 1]
                    if (picked === "0" || picked === "100" || picked === "500") {
                      const result = setRoundTo(Number(picked) as RoundTo)
                      notify(result.message)
                    }
                  }}
                >
                  <ToggleGroupItem value="0" className="min-h-[40px] px-3.5">
                    {t(lang, "round0")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="100" className="min-h-[40px] px-3.5">
                    {t(lang, "round1")}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="500" className="min-h-[40px] px-3.5">
                    {t(lang, "round5")}
                  </ToggleGroupItem>
                </ToggleGroup>
                <p className="mt-2 text-xs text-muted-foreground">{t(lang, "butalRoundHint")}</p>
              </div>
            </section>
          ) : null}

          {treasurer && others.length ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t(lang, "dangerSection")}</p>
              <div className="rounded-2xl bg-muted px-4 py-3">
                <p className="mb-2 text-sm font-medium">{t(lang, "handoff")}</p>
                <div className="flex flex-wrap gap-2">
                  {others.map((member) => (
                    <Button
                      key={member.id}
                      size="touch"
                      variant={pendingHandoffId === member.id ? "default" : "outline"}
                      aria-pressed={pendingHandoffId === member.id}
                      onClick={() =>
                        setPendingHandoffId((current) => (current === member.id ? "" : member.id))
                      }
                    >
                      <CrownIcon data-icon="inline-start" />
                      {member.name}
                    </Button>
                  ))}
                </div>
                {pending ? (
                  <div className="mt-3">
                    <p className="text-sm">{t(lang, "crownPassAsk").replace("{name}", pending.name)}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Button
                        className="btn-primary min-h-[44px]"
                        onClick={() => {
                          const result = handoff(pending.id)
                          if (result.ok) setPendingHandoffId("")
                          notify(result.message)
                        }}
                      >
                        <CrownIcon data-icon="inline-start" />
                        {t(lang, "crownPassConfirm").replace("{name}", pending.name)}
                      </Button>
                      <Button
                        variant="secondary"
                        className="btn-soft min-h-[44px]"
                        onClick={() => setPendingHandoffId("")}
                      >
                        {t(lang, "cancel")}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {!treasurer && takeoverCandidates.length ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t(lang, "dangerSection")}</p>
              <div className="overflow-hidden rounded-2xl bg-muted">
                <button
                  type="button"
                  className="flex w-full items-center gap-1 px-4 py-3 text-left text-sm font-medium text-destructive"
                  onClick={() => {
                    setTakeoverOpen((next) => !next)
                    setTakeoverError("")
                    if (!takeoverId) {
                      setTakeoverId(takeoverCandidates.some((member) => member.id === as) ? as : takeoverCandidates[0].id)
                    }
                  }}
                >
                  <TriangleAlertIcon className="size-3.5" />
                  {t(lang, "emergencyTakeoverBtn")}
                </button>
                {takeoverOpen ? (
                  <div className="flex flex-col gap-3 border-t border-border/60 px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      {t(lang, "emergencyTakeoverWarn").replace("{name}", treasName)}
                    </p>
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="f-takeover-who">{t(lang, "emergencyTakeoverWho")}</FieldLabel>
                        <select
                          id="f-takeover-who"
                          className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base"
                          value={selectedTakeover}
                          onChange={(event) => {
                            setTakeoverId(event.target.value)
                            setTakeoverError("")
                          }}
                        >
                          {takeoverCandidates.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name}
                              {member.id === as ? ` (${t(lang, "you")})` : ""}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field data-invalid={takeoverError ? true : undefined}>
                        <FieldLabel htmlFor="f-takeover-reason">{t(lang, "emergencyTakeoverReason")}</FieldLabel>
                        <Input
                          id="f-takeover-reason"
                          autoComplete="off"
                          maxLength={180}
                          value={takeoverReason}
                          placeholder={t(lang, "emergencyTakeoverReasonPh")}
                          aria-invalid={takeoverError ? true : undefined}
                          aria-describedby={takeoverError ? "f-takeover-reason-error" : undefined}
                          onChange={(event) => {
                            setTakeoverReason(event.target.value)
                            setTakeoverError("")
                          }}
                        />
                        {takeoverError ? <FieldError id="f-takeover-reason-error">{takeoverError}</FieldError> : null}
                      </Field>
                    </FieldGroup>
                    <ArmButton
                      variant="destructive"
                      className="btn-danger min-h-[48px] w-full"
                      label={
                        <>
                          <SirenIcon className="size-4" />
                          {t(lang, "emergencyTakeoverConfirm")}
                        </>
                      }
                      armedLabel={t(lang, "sure")}
                      cancelLabel={t(lang, "cancel")}
                      onConfirm={() => {
                        const result = emergencyTakeover(selectedTakeover, takeoverReason)
                        if (!result.ok) {
                          setTakeoverError(result.message)
                          return
                        }
                        setTakeoverOpen(false)
                        setTakeoverReason("")
                        setTakeoverError("")
                        toast.add({ title: result.message, timeout: 3200 })
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {treasurer ? (
            !deleteStatus.canDelete ? (
              <LockedDeleteCard
                lang={lang}
                status={deleteStatus}
                onGoReview={() => {
                  onOpenChange(false)
                  setTab(deleteStatus.pendingExpenseCount > 0 ? "gastos" : "hatian")
                }}
              />
            ) : (
              <div className="space-y-2 rounded-2xl border border-border bg-muted p-3.5">
                <p className="text-xs font-medium text-emerald-600">{t(lang, "delTripSquare")}</p>
                {!deleteStatus.isEmptyTrip ? (
                  <p className="text-xs text-muted-foreground">{t(lang, "delTripWrappedTip")}</p>
                ) : null}
                {confirmingDelete ? (
                  <div>
                    <p className="text-sm">{t(lang, "delTripWarn").replace("{name}", live.name)}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Button
                        className="btn-danger min-h-[44px] font-extrabold"
                        onClick={() => {
                          const result = deleteTrip(live.id)
                          notify(result.message)
                          if (!result.ok) return
                          onOpenChange(false)
                          router.push("/")
                        }}
                      >
                        {t(lang, "delTripYes")}
                      </Button>
                      <Button variant="secondary" className="btn-soft min-h-[44px]" onClick={() => setConfirmingDelete(false)}>
                        {t(lang, "cancel")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button className="btn-danger min-h-[44px] w-full" onClick={() => setConfirmingDelete(true)}>
                    {t(lang, "delTripForever")}
                  </Button>
                )}
              </div>
            )
          ) : (
            <MemberLeaveCard
              lang={lang}
              treasName={treasName}
              leaveStatus={leaveStatus}
              confirming={confirmingLeave}
              onArm={() => setConfirmingLeave(true)}
              onCancel={() => setConfirmingLeave(false)}
              onLeave={() => {
                const result = hideTripFromHome(live.id)
                notify(result.message)
                if (!result.ok) return
                onOpenChange(false)
                router.push("/")
              }}
            />
          )}

          {emergencyLog.length ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t(lang, "emergencyHistory")}</p>
              <details className="rounded-2xl bg-muted px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium">{t(lang, "emergencyHistory")}</summary>
                <ul className="mt-3 flex flex-col gap-3">
                  {[...emergencyLog]
                    .sort((a, b) => b.ts - a.ts)
                    .map((entry) => (
                      <li key={entry.id} className="flex flex-col gap-0.5 border-t border-border/60 pt-2 first:border-t-0 first:pt-0">
                        <p className="text-sm font-medium">{emergencyActionLabel(lang, entry.action)}</p>
                        <p className="text-xs text-muted-foreground">{entry.actorName}</p>
                        {entry.details ? <p className="text-xs text-muted-foreground">{entry.details}</p> : null}
                        <p className="text-xs text-muted-foreground">{formatEmergencyTime(entry.ts)}</p>
                      </li>
                    ))}
                </ul>
              </details>
            </section>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function LockedDeleteCard({
  lang,
  status,
  onGoReview,
}: {
  lang: Lang
  status: ReturnType<typeof getTripDeleteStatus>
  onGoReview: () => void
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-3.5">
      <div className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-border bg-background text-sm font-bold text-muted-foreground opacity-75">
        {t(lang, "delTripLocked")}
      </div>
      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>{t(lang, "delTripProtect")}</li>
        {status.unsettledTransferCount > 0 ? (
          <li>
            {t(lang, "delTripUnsettled")
              .replace("{n}", String(status.unsettledTransferCount))
              .replace("{amt}", peso(status.unsettledTotalAmount))}
          </li>
        ) : null}
        {status.pendingExpenseCount > 0 ? (
          <li>{t(lang, "delTripPending").replace("{n}", String(status.pendingExpenseCount))}</li>
        ) : null}
        {status.unconfirmedPaymentCount > 0 ? (
          <li>{t(lang, "delTripUnconfirmed").replace("{n}", String(status.unconfirmedPaymentCount))}</li>
        ) : null}
      </ul>
      <Button type="button" variant="secondary" className="btn-soft min-h-[38px] w-full text-xs" onClick={onGoReview}>
        {t(lang, "delTripGoSettle")}
      </Button>
    </div>
  )
}

function MemberLeaveCard({
  lang,
  treasName,
  leaveStatus,
  confirming,
  onArm,
  onCancel,
  onLeave,
}: {
  lang: Lang
  treasName: string
  leaveStatus: ReturnType<typeof canMemberLeaveTrip>
  confirming: boolean
  onArm: () => void
  onCancel: () => void
  onLeave: () => void
}) {
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3.5">
      <p className="text-xs text-muted-foreground">{t(lang, "delTripOnlyT").replace("{name}", treasName)}</p>
      {leaveStatus.canLeave ? (
        confirming ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button className="btn-soft min-h-[44px]" onClick={onLeave}>
              {t(lang, "hideTripYes")}
            </Button>
            <Button variant="secondary" className="btn-soft min-h-[44px]" onClick={onCancel}>
              {t(lang, "cancel")}
            </Button>
          </div>
        ) : (
          <Button variant="secondary" className="btn-soft min-h-[44px] w-full" onClick={onArm}>
            {t(lang, "hideTripBtn")}
          </Button>
        )
      ) : (
        <p className="rounded-full bg-background px-3 py-2 text-center text-xs text-muted-foreground">
          {t(lang, "hideTripLocked").replace("{amt}", peso(Math.abs(leaveStatus.myNetBalance)))}
        </p>
      )}
    </div>
  )
}

function emergencyActionLabel(lang: Lang, action: EmergencyAction) {
  if (action === "treasurer_takeover") return t(lang, "emergencyActionTakeover")
  if (action === "lock_reset") return t(lang, "emergencyActionLock")
  return t(lang, "emergencyActionCrown")
}

function formatEmergencyTime(ts: number) {
  try {
    return new Date(ts).toLocaleString()
  } catch {
    return String(ts)
  }
}
