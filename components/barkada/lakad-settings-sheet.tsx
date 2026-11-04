"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  SaveIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { PreferenceField } from "@/components/barkada/preference-field"
import { PreferenceSection } from "@/components/barkada/preference-section"
import { PreferenceSwitchRow } from "@/components/barkada/preference-switch-row"
import { SecurityHistoryEvent } from "@/components/barkada/security-history-event"
import { SettingsOptionChip } from "@/components/barkada/settings-option-chip"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/toast"
import { getTripDeleteStatus, peso } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  emergencyLogOf,
  initial,
  type EmergencyAction,
  type Lang,
  type RoundTo,
} from "@/lib/types"
import { cn } from "cn"

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

const ROUND_OPTIONS: RoundTo[] = [0, 100, 500]

export function LakadSettingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const {
    state,
    trip,
    treasurer,
    renameTrip,
    setOpen,
    setRoundTo,
    setTab,
    handoff,
    deleteTrip,
  } = useBarkada()
  const { lang } = state
  const [draftName, setDraftName] = useState("")
  const [draftOpen, setDraftOpen] = useState(false)
  const [draftRoundTo, setDraftRoundTo] = useState<RoundTo>(0)
  const [draftHandoffId, setDraftHandoffId] = useState("")
  const [roundOpen, setRoundOpen] = useState(false)
  const [handoffOpen, setHandoffOpen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    if (!open) {
      setRoundOpen(false)
      setHandoffOpen(false)
      setConfirmingDelete(false)
      return
    }
    if (!trip) return
    setDraftName(trip.name)
    setDraftOpen(trip.open)
    setDraftRoundTo(trip.roundTo || 0)
    setDraftHandoffId(trip.treasurer)
    setRoundOpen(false)
    setHandoffOpen(false)
    setConfirmingDelete(false)
  }, [open, trip])

  if (!trip) return null
  const live = trip
  const roster = activeMembers(live)
  const handoffMember = roster.find((member) => member.id === draftHandoffId) ?? null
  const emergencyLog = emergencyLogOf(live)
  const deleteStatus = getTripDeleteStatus(live)

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  function seedDrafts() {
    setDraftName(live.name)
    setDraftOpen(live.open)
    setDraftRoundTo(live.roundTo || 0)
    setDraftHandoffId(live.treasurer)
    setRoundOpen(false)
    setHandoffOpen(false)
  }

  function resetDrafts() {
    seedDrafts()
    notify(t(lang, "resetPrefsDone"))
  }

  function saveAll() {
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

    if (treasurer && draftRoundTo !== (live.roundTo || 0)) {
      const result = setRoundTo(draftRoundTo)
      lastMessage = result.message
      if (!result.ok) {
        notify(result.message)
        return
      }
    }

    if (treasurer && draftHandoffId && draftHandoffId !== live.treasurer) {
      const result = handoff(draftHandoffId)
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

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto bg-muted">
        <DrawerHeader className="px-4 py-5">
          <div className="flex items-center justify-between gap-2 text-left">
            <DrawerTitle className="font-heading text-2xl font-bold text-foreground">
              {t(lang, "lakadSettings")}
            </DrawerTitle>
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 rounded-header bg-card hover:bg-card/80"
              aria-label={t(lang, "done")}
              onClick={() => onOpenChange(false)}
            >
              <XIcon className="size-5" />
            </Button>
          </div>
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pb-4">
          <div className="flex flex-col gap-5">
            <PreferenceSection title={t(lang, "tripPrefsSection")}>
              <PreferenceField label={t(lang, "tripName")}>
                <Input
                  id="t-lakad-name"
                  maxLength={80}
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  className={fieldInputClass}
                />
              </PreferenceField>

              {treasurer ? (
                <PreferenceField label={t(lang, "approvalSection")}>
                  <PreferenceSwitchRow
                    title={t(lang, "openModeOn")}
                    description={t(lang, draftOpen ? "openOn" : "openOff")}
                    checked={draftOpen}
                    onCheckedChange={setDraftOpen}
                  />
                </PreferenceField>
              ) : null}

              {treasurer ? (
                <PreferenceField
                  label={t(lang, "barya")}
                  className="gap-2 p-2"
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
                      <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 pb-1">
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
                    ) : null
                  }
                />
              ) : null}

              {treasurer && roster.length > 1 ? (
                <PreferenceField
                  label={t(lang, "handoff")}
                  className="gap-2 p-2"
                  trailing={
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
                  }
                  footer={
                    handoffOpen ? (
                      <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 pb-1">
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
                    ) : null
                  }
                />
              ) : null}
            </PreferenceSection>

            {treasurer ? (
              <PreferenceSection title={t(lang, "dangerSection")}>
                {!deleteStatus.canDelete ? (
                  <LockedDeleteCard
                    lang={lang}
                    status={deleteStatus}
                    onGoReview={() => {
                      onOpenChange(false)
                      setTab(deleteStatus.pendingExpenseCount > 0 ? "gastos" : "hatian")
                    }}
                  />
                ) : (
                  <div className="flex w-full flex-col gap-4 rounded-3xl bg-card p-4">
                    <div className="flex items-center gap-2">
                      <CheckIcon className="size-4 shrink-0 text-success-foreground" aria-hidden />
                      <p className="text-sm font-medium text-success-foreground">
                        {t(lang, "delTripSquare")}
                      </p>
                    </div>
                    {confirmingDelete ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-sm">{t(lang, "delTripWarn").replace("{name}", live.name)}</p>
                        <div className="flex gap-2">
                          <Button
                            variant="destructive"
                            size="dock"
                            onClick={() => {
                              const result = deleteTrip(live.id)
                              notify(result.message)
                              if (!result.ok) return
                              onOpenChange(false)
                              router.push("/")
                            }}
                          >
                            <Trash2Icon className="size-4" aria-hidden />
                            {t(lang, "delTripYes")}
                          </Button>
                          <Button
                            variant="inverse"
                            size="dock"
                            onClick={() => setConfirmingDelete(false)}
                          >
                            {t(lang, "cancel")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="destructive"
                        size="dock"
                        className="w-full"
                        onClick={() => setConfirmingDelete(true)}
                      >
                        <Trash2Icon className="size-4" aria-hidden />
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
                  <ChevronDownIcon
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

        <div className="shrink-0 px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-2">
          <div className="flex w-full gap-2">
            <Button type="button" variant="inverse" size="dock" onClick={resetDrafts}>
              <RotateCcwIcon className="size-4" aria-hidden />
              {t(lang, "resetPrefs")}
            </Button>
            <Button type="button" variant="brand" size="dock" onClick={saveAll}>
              <SaveIcon className="size-4" aria-hidden />
              {t(lang, "save")}
            </Button>
          </div>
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
      <Button type="button" variant="secondary" size="dock" className="w-full" onClick={onGoReview}>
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
