"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { ViewTransition, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronRightIcon } from "lucide-react"

import { PreferenceField } from "@/components/barkada/preference-field"
import { PreferenceSection } from "@/components/barkada/preference-section"
import { PreferenceSwitchRow } from "@/components/barkada/preference-switch-row"
import { PreferencesHeader } from "@/components/barkada/preferences-header"
import { SecurityHistoryEvent } from "@/components/barkada/security-history-event"
import { SettingsOptionChip } from "@/components/barkada/settings-option-chip"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { getTripDeleteStatus, peso } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { useBarkada, useBarkadaStore } from "@/lib/store"
import { SLIDE_FROM_RIGHT, SLIDE_TO_RIGHT } from "@/lib/view-transitions"
import {
  NUDGE_COOLDOWN_MS,
  NUDGE_COOLDOWN_OPTIONS_MS,
  SULK_START_OPTIONS_DAYS,
  activeMembers,
  crownPassState,
  emergencyLogOf,
  initial,
  isRemovedViewer,
  memberName,
  nudgeCooldownForTrip,
  sulkStartForTrip,
  type EmergencyAction,
  type Lang,
  type RoundTo,
} from "@/lib/types"
import { cn } from "cn"

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

const ROUND_OPTIONS: RoundTo[] = [0, 100, 500]

function storedTripFor(tripId: string) {
  return useBarkadaStore.getState().state.lakads.find((item) => item.id === tripId) ?? null
}

export function LakadSettingsSheet({ tripId }: { tripId: string }) {
  const router = useRouter()
  const {
    state,
    trip,
    treasurer,
    renameTrip,
    setOpen,
    setRequireJoinApproval,
    setRoundTo,
    setNudgeCooldown,
    setSulkStartDays,
    setTab,
    openTrip,
    requestCrownPass,
    cancelCrownPass,
    deleteTrip,
  } = useBarkada()
  const { lang } = state
  const [draftName, setDraftName] = useState(() => storedTripFor(tripId)?.name ?? "")
  const [draftOpen, setDraftOpen] = useState(() => storedTripFor(tripId)?.open ?? false)
  const [draftRequireJoinApproval, setDraftRequireJoinApproval] = useState(
    () => storedTripFor(tripId)?.requireJoinApproval === true
  )
  const [draftRoundTo, setDraftRoundTo] = useState<RoundTo>(
    () => storedTripFor(tripId)?.roundTo || 0
  )
  const [draftNudgeCooldown, setDraftNudgeCooldown] = useState<number>(() => {
    const stored = storedTripFor(tripId)
    return stored ? nudgeCooldownForTrip(stored) : NUDGE_COOLDOWN_MS
  })
  const [draftSulkStart, setDraftSulkStart] = useState<number>(() => {
    const stored = storedTripFor(tripId)
    return stored ? sulkStartForTrip(stored) : SULK_START_OPTIONS_DAYS[1]
  })
  const [draftHandoffId, setDraftHandoffId] = useState(
    () => storedTripFor(tripId)?.treasurer ?? ""
  )
  const [roundOpen, setRoundOpen] = useState(false)
  const [cooldownOpen, setCooldownOpen] = useState(false)
  const [sulkOpen, setSulkOpen] = useState(false)
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const passWatchRef = useRef("")

  useEffect(() => {
    if (!state.onboarded) {
      router.replace("/onboarding")
      return
    }
    const found = state.lakads.find((item) => item.id === tripId)
    if (!found) {
      router.replace("/")
      return
    }
    if (state.activeId !== tripId) openTrip(tripId)
  }, [tripId, state.onboarded, state.lakads, state.activeId, openTrip, router])

  useEffect(() => {
    if (!trip || trip.id !== tripId) return
    setDraftName(trip.name)
    setDraftOpen(trip.open)
    setDraftRequireJoinApproval(trip.requireJoinApproval === true)
    setDraftRoundTo(trip.roundTo || 0)
    setDraftNudgeCooldown(nudgeCooldownForTrip(trip))
    setDraftSulkStart(sulkStartForTrip(trip))
    setDraftHandoffId(trip.treasurer)
    setRoundOpen(false)
    setCooldownOpen(false)
    setSulkOpen(false)
    setHandoffOpen(false)
    setConfirmingDelete(false)
  }, [trip, tripId])

  useEffect(() => {
    if (!trip) return
    const pass = trip.crownPass
    const key = pass ? pass.id + ":" + pass.status : ""
    const prev = passWatchRef.current
    if (prev && prev !== key) {
      const splitAt = prev.lastIndexOf(":")
      const prevId = prev.slice(0, splitAt)
      const prevStatus = prev.slice(splitAt + 1)
      if (
        prevStatus === "pending" &&
        pass?.id === prevId &&
        pass.status === "rejected"
      ) {
        toast.add({
          title: t(lang, "crownRequestDeclinedToast").replace(
            "{name}",
            memberName(trip, trip.treasurer)
          ),
          timeout: 3200,
        })
      }
    }
    passWatchRef.current = key
  }, [trip, lang])

  function close() {
    router.replace("/lakad/" + tripId, { transitionTypes: [SLIDE_TO_RIGHT] })
  }

  if (!trip || trip.id !== tripId) return null
  const live = trip
  const readOnly = isRemovedViewer(state, live)
  const roster = activeMembers(live)
  const handoffMember = roster.find((member) => member.id === draftHandoffId) ?? null
  const emergencyLog = emergencyLogOf(live)
  const deleteStatus = getTripDeleteStatus(live)
  const treasurerName = memberName(live, live.treasurer) || t(lang, "treasurer")
  const pendingPass = live.crownPass?.status === "pending" ? live.crownPass : null
  const passState = crownPassState(live, state.dirtyIds, true)
  const passTargetName = pendingPass ? memberName(live, pendingPass.toMemberId) : ""

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  function seedDrafts() {
    setDraftName(live.name)
    setDraftOpen(live.open)
    setDraftRequireJoinApproval(live.requireJoinApproval === true)
    setDraftRoundTo(live.roundTo || 0)
    setDraftNudgeCooldown(nudgeCooldownForTrip(live))
    setDraftSulkStart(sulkStartForTrip(live))
    setDraftHandoffId(live.treasurer)
    setRoundOpen(false)
    setCooldownOpen(false)
    setSulkOpen(false)
    setHandoffOpen(false)
  }

  function resetDrafts() {
    seedDrafts()
    notify(t(lang, "resetPrefsDone"))
  }

  function saveAll() {
    if (readOnly) {
      notify(t(lang, "removedViewOnly"))
      return
    }
    let lastMessage = t(lang, "save")

    if (draftName.trim() !== live.name) {
      const result = renameTrip(draftName)
      lastMessage = result.message
      if (!result.ok) {
        setDraftName(live.name)
        notify(result.message)
        return
      }
    }

    if (treasurer && draftOpen !== live.open) {
      const result = setOpen(draftOpen)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && draftRequireJoinApproval !== (live.requireJoinApproval === true)) {
      const result = setRequireJoinApproval(draftRequireJoinApproval)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && draftRoundTo !== (live.roundTo || 0)) {
      const result = setRoundTo(draftRoundTo)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && draftNudgeCooldown !== nudgeCooldownForTrip(live)) {
      const result = setNudgeCooldown(draftNudgeCooldown)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && draftSulkStart !== sulkStartForTrip(live)) {
      const result = setSulkStartDays(draftSulkStart)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && !pendingPass && draftHandoffId && draftHandoffId !== live.treasurer) {
      const result = requestCrownPass(draftHandoffId)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    notify(lastMessage)
  }

  function roundLabel(value: RoundTo) {
    if (value === 100) return t(lang, "round1")
    if (value === 500) return t(lang, "round5")
    return t(lang, "round0")
  }

  function cooldownLabel(value: number) {
    return t(lang, "nudgeCooldownOption").replace("{n}", String(Math.round(value / 60_000)))
  }

  function sulkStartLabel(value: number) {
    return t(lang, "sulkStartOption").replace("{n}", String(value))
  }

  return (
    <ViewTransition
      enter={{ [SLIDE_FROM_RIGHT]: "side-page-enter", default: "none" }}
      exit={{ [SLIDE_TO_RIGHT]: "side-page-exit", default: "none" }}
      default="none"
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-muted">
        <PreferencesHeader lang={lang} title={t(lang, "lakadSettings")} onClose={close} />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pb-4">
        <div className="flex flex-col gap-5">
          <PreferenceSection title={t(lang, "tripPrefsSection")}>
            <PreferenceField label={t(lang, "tripName")}>
              <Input
                id="t-lakad-name"
                maxLength={80}
                readOnly={readOnly}
                value={draftName}
                onChange={(event) => {
                  if (!readOnly) setDraftName(event.target.value)
                }}
                className={fieldInputClass}
              />
            </PreferenceField>

            {treasurer ? (
              <PreferenceField label={t(lang, "approvalSection")}>
                <PreferenceSwitchRow
                  title={t(lang, draftOpen ? "openModeOn" : "approvalModeOn")}
                  description={t(lang, draftOpen ? "openOn" : "openOff")}
                  checked={!draftOpen}
                  onCheckedChange={(on) => {
                    if (!readOnly) setDraftOpen(!on)
                  }}
                />
              </PreferenceField>
            ) : (
              <PreferenceField label={t(lang, "approvalSection")}>
                <div className="flex flex-col gap-1">
                  <p className="text-base font-bold text-foreground">
                    {t(lang, live.open ? "openModeOn" : "approvalModeOn")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t(lang, live.open ? "openOn" : "openOff")}
                  </p>
                </div>
              </PreferenceField>
            )}

            {treasurer ? (
              <PreferenceField
                label={t(lang, "joinApprovalSection")}
                footer={<p className="text-sm text-muted-foreground">{t(lang, "joinApprovalHint")}</p>}
              >
                <PreferenceSwitchRow
                  title={t(lang, "joinApprovalSetting")}
                  description={t(
                    lang,
                    draftRequireJoinApproval ? "joinApprovalOnDesc" : "joinApprovalOffDesc"
                  )}
                  checked={draftRequireJoinApproval}
                  onCheckedChange={(on) => {
                    if (!readOnly) setDraftRequireJoinApproval(on)
                  }}
                />
              </PreferenceField>
            ) : live.requireJoinApproval ? (
              <PreferenceField label={t(lang, "joinApprovalSection")}>
                <div className="flex flex-col gap-1">
                  <p className="text-base font-bold text-foreground">
                    {t(lang, "joinApprovalSetting")}
                  </p>
                  <p className="text-sm text-muted-foreground">{t(lang, "joinApprovalOnDesc")}</p>
                </div>
              </PreferenceField>
            ) : null}

            {treasurer ? (
              <PreferenceField
                label={t(lang, "barya")}
                trailing={
                  <div className="flex shrink-0 items-center gap-2">
                    <SettingsOptionChip
                      label={roundLabel(draftRoundTo)}
                      selected
                      onClick={() => setRoundOpen((next) => !next)}
                    />
                    <button
                      type="button"
                      aria-expanded={roundOpen}
                      aria-label={t(lang, "barya")}
                      className="flex size-5 items-center justify-center text-muted-foreground"
                      onClick={() => setRoundOpen((next) => !next)}
                    >
                      <ChevronRightIcon
                        className={cn("size-5 transition", roundOpen ? "rotate-90" : "")}
                        aria-hidden
                      />
                    </button>
                  </div>
                }
                footer={
                    roundOpen ? (
                      <div className="no-scrollbar min-w-0 overflow-x-auto overscroll-x-contain px-2 pb-1 touch-pan-x">
                        <div className="flex w-max gap-2">
                          {ROUND_OPTIONS.map((value) => (
                            <SettingsOptionChip
                              key={value}
                              label={roundLabel(value)}
                              selected={draftRoundTo === value}
                              onClick={() => {
                                setDraftRoundTo(value)
                                setRoundOpen(false)
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null
                }
              />
            ) : (
              <PreferenceField label={t(lang, "barya")}>
                <p className="text-base font-bold text-foreground">
                  {roundLabel(live.roundTo || 0)}
                </p>
              </PreferenceField>
            )}

            {treasurer ? (
              <PreferenceField
                label={t(lang, "nudgeCooldownSetting")}
                trailing={
                  <div className="flex shrink-0 items-center gap-2">
                    <SettingsOptionChip
                      label={cooldownLabel(draftNudgeCooldown)}
                      selected
                      onClick={() => setCooldownOpen((next) => !next)}
                    />
                    <button
                      type="button"
                      aria-expanded={cooldownOpen}
                      aria-label={t(lang, "nudgeCooldownSetting")}
                      className="flex size-5 items-center justify-center text-muted-foreground"
                      onClick={() => setCooldownOpen((next) => !next)}
                    >
                      <ChevronRightIcon
                        className={cn("size-5 transition", cooldownOpen ? "rotate-90" : "")}
                        aria-hidden
                      />
                    </button>
                  </div>
                }
                footer={
                  cooldownOpen ? (
                    <div className="flex flex-col gap-2 px-2 pb-1">
                      <div className="no-scrollbar min-w-0 overflow-x-auto overscroll-x-contain touch-pan-x">
                        <div className="flex w-max gap-2">
                          {NUDGE_COOLDOWN_OPTIONS_MS.map((value) => (
                            <SettingsOptionChip
                              key={value}
                              label={cooldownLabel(value)}
                              selected={draftNudgeCooldown === value}
                              onClick={() => {
                                setDraftNudgeCooldown(value)
                                setCooldownOpen(false)
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">{t(lang, "nudgeCooldownHint")}</p>
                    </div>
                  ) : null
                }
              />
            ) : (
              <PreferenceField label={t(lang, "nudgeCooldownSetting")}>
                <div className="flex flex-col gap-1">
                  <p className="text-base font-bold text-foreground">
                    {cooldownLabel(nudgeCooldownForTrip(live))}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t(lang, "nudgeCooldownHint")}
                  </p>
                </div>
              </PreferenceField>
            )}

            {treasurer ? (
              <PreferenceField
                label={t(lang, "sulkStartSetting")}
                trailing={
                  <div className="flex shrink-0 items-center gap-2">
                    <SettingsOptionChip
                      label={sulkStartLabel(draftSulkStart)}
                      selected
                      onClick={() => setSulkOpen((next) => !next)}
                    />
                    <button
                      type="button"
                      aria-expanded={sulkOpen}
                      aria-label={t(lang, "sulkStartSetting")}
                      className="flex size-5 items-center justify-center text-muted-foreground"
                      onClick={() => setSulkOpen((next) => !next)}
                    >
                      <ChevronRightIcon
                        className={cn("size-5 transition", sulkOpen ? "rotate-90" : "")}
                        aria-hidden
                      />
                    </button>
                  </div>
                }
                footer={
                  sulkOpen ? (
                    <div className="flex flex-col gap-2 px-2 pb-1">
                      <div className="no-scrollbar min-w-0 overflow-x-auto overscroll-x-contain touch-pan-x">
                        <div className="flex w-max gap-2">
                          {SULK_START_OPTIONS_DAYS.map((value) => (
                            <SettingsOptionChip
                              key={value}
                              label={sulkStartLabel(value)}
                              selected={draftSulkStart === value}
                              onClick={() => {
                                setDraftSulkStart(value)
                                setSulkOpen(false)
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">{t(lang, "sulkStartHint")}</p>
                    </div>
                  ) : null
                }
              />
            ) : (
              <PreferenceField label={t(lang, "sulkStartSetting")}>
                <div className="flex flex-col gap-1">
                  <p className="text-base font-bold text-foreground">
                    {sulkStartLabel(sulkStartForTrip(live))}
                  </p>
                  <p className="text-sm text-muted-foreground">{t(lang, "sulkStartHint")}</p>
                </div>
              </PreferenceField>
            )}

            {treasurer && roster.length > 1 ? (
              <PreferenceField label={t(lang, "handoff")}>
                {pendingPass ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {t(
                        lang,
                        passState === "queued" ? "crownRequestQueued" : "crownRequestWaiting"
                      ).replace("{name}", passTargetName)}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="self-start"
                      onClick={() => {
                        const result = cancelCrownPass(live.id)
                        notify(result.message)
                      }}
                    >
                      {t(lang, "cancel")}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-muted-foreground">
                      {t(lang, "crownPassAsk").replace("{name}", handoffMember?.name ?? "")}
                    </p>
                    <div className="flex shrink-0 items-center gap-2">
                      {handoffMember ? (
                        <SettingsOptionChip
                          label={handoffMember.name}
                          selected
                          leading={
                            <span className="flex size-5 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
                              {initial(handoffMember.name)}
                            </span>
                          }
                          onClick={() => setHandoffOpen((next) => !next)}
                        />
                      ) : null}
                      <button
                        type="button"
                        aria-expanded={handoffOpen}
                        aria-label={t(lang, "handoff")}
                        className="flex size-5 items-center justify-center text-muted-foreground"
                        onClick={() => setHandoffOpen((next) => !next)}
                      >
                        <ChevronRightIcon
                          className={cn("size-5 transition", handoffOpen ? "rotate-90" : "")}
                          aria-hidden
                        />
                      </button>
                    </div>
                  </div>
                )}
                {!pendingPass && handoffOpen ? (
                  <div className="no-scrollbar min-w-0 overflow-x-auto overscroll-x-contain px-2 pb-1 touch-pan-x">
                    <div className="flex w-max gap-2">
                      {roster.map((member) => (
                        <SettingsOptionChip
                          key={member.id}
                          label={member.name}
                          selected={draftHandoffId === member.id}
                          leading={
                            <span className="flex size-5 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
                              {initial(member.name)}
                            </span>
                          }
                          onClick={() => {
                            setDraftHandoffId(member.id)
                            setHandoffOpen(false)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
              </PreferenceField>
            ) : null}

            {!treasurer ? (
              <p className="px-4 text-sm text-muted-foreground">
                {t(lang, "onlyTreasurerCanChange").replace("{name}", treasurerName)}
              </p>
            ) : null}
          </PreferenceSection>

          {treasurer ? (
            <PreferenceSection title={t(lang, "dangerSection")}>
              {!deleteStatus.canDelete ? (
                <LockedDeleteCard
                  lang={lang}
                  status={deleteStatus}
                  onGoReview={() => {
                    setTab(deleteStatus.pendingExpenseCount > 0 ? "gastos" : "hatian")
                    router.push("/lakad/" + tripId, {
                      transitionTypes: [SLIDE_TO_RIGHT],
                    })
                  }}
                />
              ) : (
                <div className="flex w-full flex-col gap-4 rounded-3xl bg-card p-4">
                  <div className="flex items-center gap-2">
                    <DesignIcon name="check" className="size-4 shrink-0 text-success-foreground" aria-hidden />
                    <p className="text-sm font-medium text-success-foreground">
                      {t(lang, "delTripSquare")}
                    </p>
                  </div>
                  {confirmingDelete ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm">{t(lang, "delTripWarn").replace("{name}", live.name)}</p>
                      <div className="flex gap-2">
                        <Button className="flex-1"
                          variant="destructive"
                          size="lg"
                          onClick={() => {
                            const result = deleteTrip(live.id)
                            notify(result.message)
                            if (!result.ok) return
                            router.push("/", { transitionTypes: [SLIDE_TO_RIGHT] })
                          }}
                        >
                          <DesignIcon name="delete" className="size-4" aria-hidden />
                          {t(lang, "delTripYes")}
                        </Button>
                        <Button className="flex-1"
                          variant="secondary"
                          size="lg"
                          onClick={() => setConfirmingDelete(false)}
                        >
                          {t(lang, "cancel")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="destructive"
                      size="lg"
                      className="w-full flex-1"
                      onClick={() => setConfirmingDelete(true)}
                    >
                      <DesignIcon name="delete" className="size-4" aria-hidden />
                      {t(lang, "delTripForever")}
                    </Button>
                  )}
                </div>
              )}
            </PreferenceSection>
          ) : null}

          {emergencyLog.length ? (
            <details open className="group flex w-full flex-col items-stretch">
              <summary className="flex cursor-pointer list-none items-center justify-between px-2 py-4 text-base font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
                <span>{t(lang, "emergencyHistory")}</span>
                <DesignIcon name="expandProfileMenu"
                  className="size-5 transition group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="rounded-3xl border border-border bg-card p-4">
                <ul className="flex flex-col">
                  {[...emergencyLog]
                    .sort((a, b) => b.ts - a.ts)
                    .map((entry, index) => (
                      <li key={entry.id}>
                        {index > 0 ? <Separator className="my-3" /> : null}
                        <SecurityHistoryEvent
                          title={emergencyActionLabel(lang, entry.action)}
                          description={entry.details || entry.actorName}
                          timestamp={formatEmergencyTime(entry.ts)}
                        />
                      </li>
                    ))}
                </ul>
              </div>
            </details>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
        {readOnly ? (
          <p className="rounded-2xl bg-alert-warning px-4 py-3 text-sm font-medium text-alert-warning-foreground">
            {t(lang, "removedViewOnly")}
          </p>
        ) : (
          <div className="flex w-full gap-2">
            <Button className="flex-1" type="button" variant="secondary" size="lg" onClick={resetDrafts}>
              <DesignIcon name="reset" className="size-4" aria-hidden />
              {t(lang, "resetPrefs")}
            </Button>
            <Button className="flex-1" type="button" variant="primary" size="lg" onClick={saveAll}>
              <DesignIcon name="save" className="size-4" aria-hidden />
              {t(lang, "save")}
            </Button>
          </div>
        )}
      </div>
      </div>
    </ViewTransition>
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
    <div className="flex w-full flex-col gap-3 rounded-3xl bg-card p-4">
      <div className="flex min-h-14 w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border border-border bg-muted text-sm font-bold text-muted-foreground opacity-75">
        {t(lang, "delTripLocked")}
      </div>
      <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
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
      <Button type="button" variant="secondary" size="lg" className="w-full flex-1" onClick={onGoReview}>
        {t(lang, "delTripGoSettle")}
      </Button>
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
