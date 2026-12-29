"use client"

import { useEffect, useRef, useState } from "react"
import {
  BellIcon,
  CopyIcon,
  CrownIcon,
  HourglassIcon,
  PartyPopperIcon,
} from "lucide-react"

import { CopyAction } from "@/components/barkada/copy-action"
import { DesignIcon } from "@/components/design-system/icons"
import { HatianActionSheet } from "@/components/barkada/hatian-action-sheet"
import { PaymentHistoryCard } from "@/components/barkada/payment-history-card"
import { SectionFilterHeader } from "@/components/barkada/section-filter-header"
import {
  SettlementCard,
  type SettlementCta,
  type SettlementPortrait,
} from "@/components/barkada/settlement-card"
import { MascotAvatar } from "@/components/barkada/tali-strip"
import { WrappedCta } from "@/components/barkada/wrapped-cta"
import { ActiveFilterChip, FilteredEmpty } from "@/components/ui/active-filter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { toast } from "@/components/ui/toast"
import {
  balances,
  daysOwed,
  explainMemberBalance,
  fmtDate,
  peso,
  transfers,
} from "@/lib/calc"
import { signTaliNudge } from "@/lib/companion-ai"
import { sulkMeta, t, type CopyKey } from "@/lib/i18n"
import {
  canCancelSent,
  canConfirmTransfer,
  canMarkTransferSent,
  canNudgeTransfer,
  hatianViewerRole,
} from "@/lib/payments"
import { reminder } from "@/lib/reminders"
import { useBarkada } from "@/lib/store"
import {
  DAY,
  PERSONAS,
  activeMembers,
  hasCooldownNudge,
  isRemovedViewer,
  isTreasurer,
  memberName,
  nudgeCooldownForTrip,
  nudgeCooldownRemainingMs,
  pairSeenZonedCount,
  sulkStartForTrip,
  type Lang,
  type Nudge,
  type Persona,
  type Transfer,
  type Trip,
} from "@/lib/types"
import { cn } from "@/lib/utils"

const PERSONA_COPY: Record<Persona, CopyKey> = {
  default: "personaDefault",
  conyo: "personaConyo",
  tita: "personaTita",
  corporate: "personaCorporate",
  guilttrip: "personaGuilt",
}

type HatianScope = "mine" | "all"
type SettleFilter = "all" | "needsConfirm" | "overdue"
type HistoryFilter = "all" | "onTime" | "delayed"

export function HatianView({
  onCopy,
  focusKey,
  onFocused,
  onOpenWrapped,
}: {
  onCopy: (text: string, label: string) => boolean | void | Promise<boolean | void>
  focusKey?: string | null
  onFocused?: () => void
  onOpenWrapped: () => void
}) {
  const store = useBarkada()
  const { state, trip, now, markPaid, confirmPayment, undoPayment, sendNudge } = store
  const offset = state.offset || 0
  const readOnly = !!trip && isRemovedViewer(state, trip)
  const treasurer = trip && !readOnly ? isTreasurer(state, trip) : false
  const [hatianScope, setHatianScope] = useState<HatianScope>(treasurer ? "all" : "mine")
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null)
  const [expandedMathId, setExpandedMathId] = useState<string | null>(null)
  const [nudgeKey, setNudgeKey] = useState<string | null>(null)
  const [cooldownKey, setCooldownKey] = useState<string | null>(null)
  const [cardPersona, setCardPersona] = useState<Record<string, Persona>>({})
  const [settleFilter, setSettleFilter] = useState<SettleFilter>("all")
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all")
  const [settleFilterOpen, setSettleFilterOpen] = useState(false)
  const [historyFilterOpen, setHistoryFilterOpen] = useState(false)
  const [payBusy, setPayBusy] = useState(false)
  const payBusyRef = useRef(false)
  const cardRefs = useRef<Record<string, HTMLElement | null>>({})

  function runPay(fn: () => { ok: boolean; message: string }) {
    if (payBusyRef.current) return
    payBusyRef.current = true
    setPayBusy(true)
    const result = fn()
    toast.add({ title: result.message, timeout: 1800 })
    payBusyRef.current = false
    setPayBusy(false)
  }

  useEffect(() => {
    setHatianScope(treasurer ? "all" : "mine")
  }, [trip?.id, state.as, treasurer])

  useEffect(() => {
    if (!focusKey) return
    setNudgeKey(null)
    setCooldownKey(null)
    setSettleFilter("all")
    setHatianScope((scope) => {
      if (scope === "all") return scope
      const [from, to] = focusKey.split(">")
      if (from === state.as || to === state.as) return scope
      return "all"
    })
    const frame = window.requestAnimationFrame(() => {
      cardRefs.current[focusKey]?.scrollIntoView({ behavior: "smooth", block: "center" })
      onFocused?.()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focusKey, onFocused, state.as])

  if (!trip) return null
  const cooldownMs = nudgeCooldownForTrip(trip)
  const sulkStartDays = sulkStartForTrip(trip)
  const { lang, as, persona } = state
  const list = transfers(trip)
  const mine = list.filter((row) => row.from === as || row.to === as)
  const scopeList = hatianScope === "mine" ? mine : list
  const sent = trip.payments.filter((payment) => payment.status === "sent")
  const done = trip.payments
    .filter((payment) => payment.status === "confirmed")
    .slice()
    .sort((a, b) => b.ts - a.ts)
  const selectedPayment = trip.payments.find((payment) => payment.id === selectedPaymentId) ?? null

  function keyOf(row: Transfer) {
    return row.from + ">" + row.to
  }

  function personaOf(key: string) {
    return cardPersona[key] ?? persona
  }

  const visible = scopeList.filter((row) => {
    const pending = sent.find((payment) => payment.from === row.from && payment.to === row.to)
    const days = daysOwed(trip, row.from, now)
    const overdue = sulkMeta(lang, days, sulkStartDays).level >= 3
    if (settleFilter === "needsConfirm") return !!pending
    if (settleFilter === "overdue") return overdue && !pending
    return true
  })
  const settleCounts: Record<SettleFilter, number> = {
    all: scopeList.length,
    needsConfirm: scopeList.filter((row) =>
      sent.some((payment) => payment.from === row.from && payment.to === row.to)
    ).length,
    overdue: scopeList.filter((row) => {
      const pending = sent.some(
        (payment) => payment.from === row.from && payment.to === row.to
      )
      return !pending && sulkMeta(lang, daysOwed(trip, row.from, now), sulkStartDays).level >= 3
    }).length,
  }
  const settleEmpty: Record<Exclude<SettleFilter, "all">, CopyKey> = {
    needsConfirm: "filterEmptyNeedsConfirm",
    overdue: "filterEmptyOverdue",
  }

  const history = done.filter((payment) => {
    if (historyFilter === "onTime") return !payment.daysLate
    if (historyFilter === "delayed") return !!payment.daysLate
    return true
  })
  const historyCounts: Record<HistoryFilter, number> = {
    all: done.length,
    onTime: done.filter((payment) => !payment.daysLate).length,
    delayed: done.filter((payment) => !!payment.daysLate).length,
  }
  const historyEmpty: Record<Exclude<HistoryFilter, "all">, CopyKey> = {
    onTime: "filterEmptyOnTime",
    delayed: "filterEmptyDelayed",
  }

  const nudgeRow = nudgeKey
    ? list.find((row) => keyOf(row) === nudgeKey) ?? null
    : null
  const cooldownRow = cooldownKey
    ? list.find((row) => keyOf(row) === cooldownKey) ?? null
    : null

  return (
    <div className="flex flex-col gap-8">
      <div className="flex w-full items-center rounded-settle-tabs bg-card p-1">
        {(
          [
            ["mine", t(lang, "myHatian").replace("{n}", String(mine.length))],
            ["all", t(lang, "allHatian").replace("{n}", String(list.length))],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setHatianScope(value)}
            className={cn(
              "min-w-0 flex-1 rounded-header px-4 py-2.5 text-center text-base font-semibold whitespace-nowrap transition",
              hatianScope === value
                ? "bg-foreground text-background"
                : "bg-transparent text-muted-foreground"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="flex flex-col items-center gap-4">
        <SectionFilterHeader
          lang={lang}
          title={t(lang, "settle")}
          onFilter={() => setSettleFilterOpen(true)}
        />
        {settleFilter !== "all" ? (
          <div className="flex w-full flex-wrap items-center gap-2 px-2">
            <ActiveFilterChip
              label={t(lang, settleFilter === "needsConfirm" ? "filterNeedsConfirm" : "filterOverdue")}
              clearLabel={t(lang, "filterClear")}
              onClear={() => setSettleFilter("all")}
            />
          </div>
        ) : null}

        {visible.length ? (
          <div className="flex w-full flex-col gap-2">
            {visible.map((row) => {
              const key = keyOf(row)
              const pending = sent.find(
                (payment) => payment.from === row.from && payment.to === row.to
              )
              const role = hatianViewerRole(as, trip.treasurer, row.from, row.to)
              const days = daysOwed(trip, row.from, now)
              const meta = sulkMeta(lang, days, sulkStartDays)
              const fromName = memberName(trip, row.from)
              const toName = memberName(trip, row.to)
              const showConfirm =
                !readOnly && !!pending && canConfirmTransfer(as, trip.treasurer, row.from, row.to)
              const showMarkPaid =
                !readOnly && !pending && canMarkTransferSent(as, trip.treasurer, row.from, row.to)
              const showIvePaid = showMarkPaid && role === "debtor"
              const showMarkPaidBehalf =
                showMarkPaid && (role === "creditor" || role === "treasurer_overseeing")
              const showUndo = !readOnly && !!pending && canCancelSent(as, trip, pending)
              const showWaiting = !readOnly && !!pending && role === "debtor"
              const showNudge =
                !readOnly && canNudgeTransfer(as, trip.treasurer, row.from, row.to) && !pending
              const showSulk = meta.level >= 3 && !pending
              const portrait: SettlementPortrait = showConfirm
                ? "celebration"
                : showSulk
                  ? "overdue"
                  : "current"
              const cta: SettlementCta = showConfirm
                ? "confirm"
                : showIvePaid
                  ? "ivePaid"
                  : showMarkPaidBehalf
                    ? "markPaid"
                    : "none"
              const subtitle =
                role === "debtor"
                  ? t(lang, "youPay").replace("{name}", toName)
                  : role === "creditor"
                    ? t(lang, "youCollect").replace("{name}", fromName)
                    : t(lang, "treasOversight")
                        .replace("{from}", fromName)
                        .replace("{to}", toName)
              const mathId = row.from + "-" + row.to
              const expanded = expandedMathId === mathId

              return (
                <SettlementCard
                  key={key}
                  lang={lang}
                  fromName={fromName}
                  toName={toName}
                  subtitle={subtitle}
                  amountCents={row.pay}
                  portrait={portrait}
                  days={days}
                  sulkStartDays={sulkStartDays}
                  sulkName={fromName}
                  showSulk={showSulk}
                  cta={cta}
                  expanded={expanded}
                  showNudge={showNudge}
                  payBusy={payBusy}
                  waitingText={
                    showWaiting
                      ? t(lang, "sentWait").replace("{name}", toName)
                      : undefined
                  }
                  undoLabel={
                    showUndo
                      ? role === "debtor"
                        ? t(lang, "cancel")
                        : t(lang, "notPaidYetUndo")
                      : undefined
                  }
                  onToggleExpand={() =>
                    setExpandedMathId((current) => (current === mathId ? null : mathId))
                  }
                  onNudge={() => {
                    const remaining = nudgeCooldownRemainingMs(
                      trip.nudges,
                      row.from,
                      row.to,
                      trip.treasurer,
                      now,
                      cooldownMs
                    )
                    if (remaining > 0) {
                      setNudgeKey(null)
                      setCooldownKey(key)
                      return
                    }
                    setCooldownKey(null)
                    setNudgeKey(key)
                  }}
                  onConfirm={
                    pending && showConfirm
                      ? () => runPay(() => confirmPayment(pending.id))
                      : undefined
                  }
                  onMarkPaid={() => {
                    if (readOnly) return
                    runPay(() => markPaid(row.from, row.to, row.amount))
                  }}
                  onUndo={
                    pending && showUndo
                      ? () => runPay(() => undoPayment(pending.id))
                      : undefined
                  }
                  cardRef={(node) => {
                    cardRefs.current[key] = node
                  }}
                  className={
                    focusKey === key
                      ? "rounded-4xl ring-2 ring-brand ring-offset-2 ring-offset-surface"
                      : undefined
                  }
                >
                  {expanded ? (
                    <MathBreakdown trip={trip} row={row} lang={lang} viewerId={as} />
                  ) : null}
                </SettlementCard>
              )
            })}
          </div>
        ) : settleFilter !== "all" && scopeList.length > 0 ? (
          <FilteredEmpty
            message={t(lang, settleEmpty[settleFilter])}
            showAllLabel={t(lang, "filterShowAll")}
            onShowAll={() => setSettleFilter("all")}
            className="w-full"
          />
        ) : list.length && hatianScope === "mine" ? (
          <Empty className="w-full border">
            <EmptyHeader>
              <EmptyTitle>{t(lang, "noMyDebts")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : trip.expenses.length > 0 && list.length === 0 ? (
          <Card className="w-full border-primary">
            <CardHeader>
              <CardTitle className="flex items-start gap-2">
                <PartyPopperIcon className="mt-0.5 size-5 shrink-0" />
                <span>{t(lang, "wrappedCelebrate")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <WrappedCta trip={trip} variant="celebrate" lang={lang} onOpen={onOpenWrapped} />
            </CardContent>
          </Card>
        ) : (
          <Empty className="w-full border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PartyPopperIcon />
              </EmptyMedia>
              <EmptyTitle>{t(lang, "noDebts")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </section>

      {done.length ? (
        <section className="flex flex-col items-center gap-4">
          <SectionFilterHeader
            lang={lang}
            title={t(lang, "payments")}
            onFilter={() => setHistoryFilterOpen(true)}
          />
          {historyFilter !== "all" ? (
            <div className="flex w-full flex-wrap items-center gap-2 px-2">
              <ActiveFilterChip
                label={t(lang, historyFilter === "onTime" ? "filterOnTime" : "filterDelayed")}
                clearLabel={t(lang, "filterClear")}
                onClear={() => setHistoryFilter("all")}
              />
            </div>
          ) : null}
          {history.length ? (
            <div className="flex w-full flex-col gap-2">
              {history.map((payment) => {
                const fromName = memberName(trip, payment.from)
                const toName = memberName(trip, payment.to)
                const meta = payment.daysLate
                  ? t(lang, "daysBeforePaying").replace("{n}", String(payment.daysLate))
                  : t(lang, "paidOnTime")
                return (
                  <PaymentHistoryCard
                    key={payment.id}
                    fromName={fromName}
                    toName={toName}
                    meta={`${fmtDate(payment.ts)} · ${meta}`}
                    amountCents={payment.amount}
                    onClick={() => setSelectedPaymentId(payment.id)}
                  />
                )
              })}
            </div>
          ) : (
            <FilteredEmpty
              message={t(lang, historyEmpty[historyFilter as Exclude<HistoryFilter, "all">])}
              showAllLabel={t(lang, "filterShowAll")}
              onShowAll={() => setHistoryFilter("all")}
              className="w-full"
            />
          )}
        </section>
      ) : null}

      <HatianActionSheet
        payment={selectedPayment}
        open={!!selectedPayment}
        onOpenChange={(next) => {
          if (!next) setSelectedPaymentId(null)
        }}
      />

      <Drawer open={settleFilterOpen} onOpenChange={setSettleFilterOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto h-fit">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "filterBy")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {(
              [
                ["all", "filterAll"],
                ["needsConfirm", "filterNeedsConfirm"],
                ["overdue", "filterOverdue"],
              ] as const
            ).map(([value, key]) => (
              <Button
                key={value}
                variant={settleFilter === value ? "default" : "outline"}
                size="cta"
                onClick={() => {
                  setSettleFilter(value)
                  setSettleFilterOpen(false)
                }}
              >
                {`${t(lang, key)} (${settleCounts[value]})`}
              </Button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={historyFilterOpen} onOpenChange={setHistoryFilterOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto h-fit">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "filterBy")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {(
              [
                ["all", "filterAll"],
                ["onTime", "filterOnTime"],
                ["delayed", "filterDelayed"],
              ] as const
            ).map(([value, key]) => (
              <Button
                key={value}
                variant={historyFilter === value ? "default" : "outline"}
                size="cta"
                onClick={() => {
                  setHistoryFilter(value)
                  setHistoryFilterOpen(false)
                }}
              >
                {`${t(lang, key)} (${historyCounts[value]})`}
              </Button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      <NudgeCooldownSheet
        key={cooldownKey ?? "cooldown-closed"}
        open={!!cooldownRow}
        lang={lang}
        nudges={trip.nudges}
        debtorId={cooldownRow?.from ?? ""}
        creditorId={cooldownRow?.to ?? ""}
        treasurerId={trip.treasurer}
        cooldownMs={cooldownMs}
        offset={offset}
        now={now}
        onOpenChange={(open) => {
          if (!open) setCooldownKey(null)
        }}
        onNudgeNow={() => {
          if (!cooldownRow) return
          const key = keyOf(cooldownRow)
          setCooldownKey(null)
          setNudgeKey(key)
        }}
      />

      <Drawer
        open={!!nudgeRow}
        onOpenChange={(open) => {
          if (!open) setNudgeKey(null)
        }}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto h-fit">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "nudge")}</DrawerTitle>
            <DrawerDescription>{t(lang, "nudgeSheetBody")}</DrawerDescription>
          </DrawerHeader>
          {nudgeRow ? (
            <NudgeComposer
              key={keyOf(nudgeRow)}
              trip={trip}
              row={nudgeRow}
              lang={lang}
              tone={personaOf(keyOf(nudgeRow))}
              preview={signTaliNudge(
                reminder(trip, nudgeRow, personaOf(keyOf(nudgeRow)), "tl", now, {
                  fromTreasurer:
                    hatianViewerRole(as, trip.treasurer, nudgeRow.from, nudgeRow.to) ===
                    "treasurer_overseeing",
                })
              )}
              nudgeLocked={hasCooldownNudge(
                trip.nudges,
                nudgeRow.from,
                nudgeRow.to,
                trip.treasurer,
                now,
                cooldownMs
              )}
              fromTreasurer={
                hatianViewerRole(as, trip.treasurer, nudgeRow.from, nudgeRow.to) ===
                "treasurer_overseeing"
              }
              seenCount={pairSeenZonedCount(
                trip.nudges,
                nudgeRow.from,
                nudgeRow.to,
                trip.treasurer
              )}
              onTone={(next) =>
                setCardPersona((prev) => ({ ...prev, [keyOf(nudgeRow)]: next }))
              }
              onNudge={(message) => {
                const result = sendNudge(
                  nudgeRow.from,
                  nudgeRow.to,
                  nudgeRow.amount,
                  personaOf(keyOf(nudgeRow)),
                  message
                )
                toast.add({ title: result.message, timeout: 1800 })
                setNudgeKey(null)
              }}
              onCopy={(message) => onCopy(message, t(lang, "msgCopied"))}
            />
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  )
}

function formatNudgeCooldown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

function NudgeCooldownSheet({
  open,
  lang,
  nudges,
  debtorId,
  creditorId,
  treasurerId,
  cooldownMs,
  offset,
  now,
  onOpenChange,
  onNudgeNow,
}: {
  open: boolean
  lang: Lang
  nudges: Nudge[] | undefined
  debtorId: string
  creditorId: string
  treasurerId: string
  cooldownMs: number
  offset: number
  now: number
  onOpenChange: (open: boolean) => void
  onNudgeNow: () => void
}) {
  const [liveRemaining, setLiveRemaining] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    const id = window.setInterval(() => {
      setLiveRemaining(
        nudgeCooldownRemainingMs(
          nudges,
          debtorId,
          creditorId,
          treasurerId,
          Date.now() + offset * DAY,
          cooldownMs
        )
      )
    }, 1000)
    return () => window.clearInterval(id)
  }, [open, nudges, debtorId, creditorId, treasurerId, cooldownMs, offset])

  const remaining = open
    ? (liveRemaining ??
      nudgeCooldownRemainingMs(nudges, debtorId, creditorId, treasurerId, now, cooldownMs))
    : 0
  const ready = remaining <= 0

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto h-fit">
        <DrawerHeader className="items-center gap-1 pb-2 text-center">
          <span className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-brand/10 text-brand-muted">
            <HourglassIcon className="size-6" aria-hidden />
          </span>
          <DrawerTitle>{t(lang, "nudgeCooldownTitle")}</DrawerTitle>
          <DrawerDescription>{t(lang, "nudgeCooldownBody")}</DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <p
            className="rounded-2xl bg-muted px-4 py-4 text-center font-heading text-4xl font-bold tabular-nums text-foreground"
            aria-live="polite"
          >
            {formatNudgeCooldown(remaining)}
          </p>
          {ready ? (
            <Button type="button" size="cta" onClick={onNudgeNow}>
              <DesignIcon
                name="nudge"
                data-icon="inline-start"
                className="[&_path]:stroke-current"
              />
              {t(lang, "nudgeNow")}
            </Button>
          ) : (
            <Button type="button" size="cta" variant="outline" onClick={() => onOpenChange(false)}>
              {t(lang, "nudgeLater")}
            </Button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function NudgeComposer({
  trip,
  row,
  lang,
  tone,
  preview,
  nudgeLocked,
  fromTreasurer,
  seenCount,
  onTone,
  onNudge,
  onCopy,
}: {
  trip: Trip
  row: Transfer
  lang: Lang
  tone: Persona
  preview: string
  nudgeLocked: boolean
  fromTreasurer: boolean
  seenCount: number
  onTone: (persona: Persona) => void
  onNudge: (message: string) => void
  onCopy: (message: string) => boolean | void | Promise<boolean | void>
}) {
  const fromName = memberName(trip, row.from)
  const toName = memberName(trip, row.to)
  const toneIndex = Math.max(
    0,
    activeMembers(trip).findIndex((member) => member.id === row.from)
  )
  // Keep edits scoped to the generated message they started from, so picking
  // another tone swaps in that tone's fresh parinig.
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null)
  const message = draft && draft.base === preview ? draft.text : preview
  const outgoing = message.trim() ? message : preview

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <div className="flex items-center gap-3 rounded-2xl bg-muted p-3">
          <TallyAvatar name={fromName} toneIndex={toneIndex} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-2xs font-bold tracking-wide text-brand-muted uppercase">
              {trip.name}
            </p>
            <p className="truncate font-heading text-base font-bold text-foreground">
              {t(lang, "nudgeInApp").replace("{name}", fromName)}
            </p>
          </div>
          <span className="shrink-0 font-heading text-lg font-bold text-foreground tabular-nums">
            {peso(row.amount)}
          </span>
        </div>

        {fromTreasurer ? (
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-muted">
            <CrownIcon className="size-3.5" aria-hidden />
            {t(lang, "treasAssistNudge")}
          </p>
        ) : null}

        <div className="flex items-start gap-2.5">
          <MascotAvatar />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="text-sm leading-none font-medium">{t(lang, "nudgeToneLabel")}</p>
            <div className="flex flex-wrap gap-1.5">
              {PERSONAS.map((item) => {
                const active = tone === item.id
                return (
                  <Button
                    key={item.id}
                    type="button"
                    size="xs"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    className="h-8 rounded-full px-3 text-xs font-semibold"
                    onClick={() => onTone(item.id)}
                  >
                    {t(lang, PERSONA_COPY[item.id])}
                  </Button>
                )
              })}
            </div>
          </div>
        </div>

        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="nudge-message">{t(lang, "nudgeMessageLabel")}</FieldLabel>
            {nudgeLocked ? (
              <Badge variant="secondary">
                <BellIcon className="size-3.5" aria-hidden />
                {t(lang, "nudgedPending")}
              </Badge>
            ) : seenCount > 0 ? (
              <Badge variant="secondary">
                {t(lang, "seenZoner").replace("{n}", String(seenCount))}
              </Badge>
            ) : null}
          </div>
          <Textarea
            id="nudge-message"
            rows={5}
            maxLength={600}
            value={message}
            className="min-h-32 leading-relaxed"
            onChange={(event) => {
              const value = event.target.value
              setDraft({ base: preview, text: value })
            }}
          />
        </Field>
      </div>

      <DrawerFooter>
        <Button
          type="button"
          size="cta"
          disabled={nudgeLocked}
          onClick={() => onNudge(outgoing)}
        >
          <DesignIcon
            name="nudge"
            data-icon="inline-start"
            className="[&_path]:stroke-current"
          />
          {nudgeLocked
            ? t(lang, "nudgedPending")
            : fromTreasurer
              ? t(lang, "nudgeFor").replace("{from}", fromName).replace("{to}", toName)
              : t(lang, "taliNudge")}
        </Button>
        <CopyAction
          variant="outline"
          size="cta"
          copiedLabel={t(lang, "copyDone")}
          onCopy={() => onCopy(outgoing)}
        >
          <CopyIcon data-icon="inline-start" />
          {t(lang, "copyForGc")}
        </CopyAction>
      </DrawerFooter>
    </>
  )
}

function signedPeso(cents: number) {
  return (cents > 0 ? "+" : "") + peso(cents)
}

function MathBreakdown({
  trip,
  row,
  lang,
  viewerId,
}: {
  trip: Trip
  row: Transfer
  lang: Lang
  viewerId: string
}) {
  const mine = viewerId === row.from
  const fromName = memberName(trip, row.from)
  const toName = memberName(trip, row.to)
  const who = mine ? t(lang, "you") : fromName
  const math = explainMemberBalance(trip, row.from)
  const payNet = math.confirmedSentByMe - math.confirmedReceivedByMe

  return (
    <div className="w-full space-y-3 rounded-xl border border-border bg-background/70 p-3 font-mono text-xs">
      <div className="space-y-1.5">
        <p className="font-sans font-semibold">🧾 {t(lang, "mathReceipt")}</p>
        {math.lineItems.map((item) => {
          if (item.myShare > 0 && item.iPaid === 0) {
            return (
              <div key={item.id} className="flex items-start justify-between gap-2">
                <span className="min-w-0 wrap-break-word">
                  {item.title} ({t(lang, "mathPaidBy").replace("{name}", item.payerName)})
                </span>
                <span className="shrink-0 text-l3 tabular-nums">{peso(-item.myShare)}</span>
              </div>
            )
          }
          if (item.iPaid > 0) {
            return (
              <div key={item.id} className="flex items-start justify-between gap-2">
                <span className="min-w-0 wrap-break-word">
                  {item.title} (
                  {t(lang, "mathFronted")
                    .replace("{who}", who)
                    .replace("{paid}", peso(item.iPaid))
                    .replace("{share}", peso(item.myShare))}
                  )
                </span>
                <span className="shrink-0 text-l0 tabular-nums">{signedPeso(item.netImpact)}</span>
              </div>
            )
          }
          if (item.isLibreForMe) {
            return (
              <div key={item.id} className="flex items-start justify-between gap-2">
                <span className="min-w-0 wrap-break-word">
                  🎁 {item.title} ({t(lang, "mathLibre")})
                </span>
                <span className="shrink-0 tabular-nums">{peso(0)}</span>
              </div>
            )
          }
          return null
        })}
        {math.confirmedSentByMe > 0 || math.confirmedReceivedByMe > 0 ? (
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 wrap-break-word">✅ {t(lang, "mathConfirmedPays")}</span>
            <span className="shrink-0 tabular-nums">{signedPeso(payNet)}</span>
          </div>
        ) : null}
      </div>
      <div className="space-y-1 border-t border-dashed border-border pt-2">
        <p className="font-sans font-semibold">🧮 {t(lang, "mathFormula")}</p>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 wrap-break-word">{t(lang, "mathConsumed").replace("{who}", who)}</span>
          <span className="shrink-0 tabular-nums">{peso(-math.totalMyConsumption)}</span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 wrap-break-word">{t(lang, "mathAbono").replace("{who}", who)}</span>
          <span className="shrink-0 text-l0 tabular-nums">{signedPeso(math.totalPaidByMe)}</span>
        </div>
        {math.confirmedSentByMe > 0 || math.confirmedReceivedByMe > 0 ? (
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 wrap-break-word">{t(lang, "mathConfirmed")}</span>
            <span className="shrink-0 tabular-nums">{signedPeso(payNet)}</span>
          </div>
        ) : null}
        <div className="flex items-start justify-between gap-2 font-semibold">
          <span className="min-w-0 wrap-break-word">
            {mine
              ? t(lang, "mathNetOweYou").replace("{amt}", peso(Math.abs(math.netBalance)))
              : t(lang, "mathNetOweThem")
                  .replace("{name}", fromName)
                  .replace("{amt}", peso(Math.abs(math.netBalance)))}
          </span>
        </div>
        {row.roundingDiff !== 0 ? (
          <p className="min-w-0 wrap-break-word">
            🪙{" "}
            {t(lang, "mathButalAdj")
              .replace("{diff}", signedPeso(row.roundingDiff))
              .replace("{amt}", peso(row.pay))}
          </p>
        ) : null}
      </div>
      <div className="rounded-lg border border-primary/20 bg-primary/10 p-2.5 font-sans text-xs leading-relaxed">
        🦦💡{" "}
        {t(lang, "mathSmartSettle")
          .replaceAll("{creditor}", toName)
          .replace("{owed}", peso(balances(trip)[row.to] || 0))
          .replace("{raw}", String(math.rawPairwiseCount))
          .replace("{amt}", peso(row.pay))}
      </div>
    </div>
  )
}
