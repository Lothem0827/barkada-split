"use client"

import { useState } from "react"
import { ChevronDownIcon } from "lucide-react"

import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { balances, explainMemberBalance, peso, transfers } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { memberName, type Lang, type Transfer, type Trip } from "@/lib/types"
import { cn } from "@/lib/utils"

function signedPeso(cents: number) {
  return (cents > 0 ? "+" : "") + peso(cents)
}

export function MemberConsumptionBreakdown({
  trip,
  memberId,
  viewerId,
  lang,
  row,
}: {
  trip: Trip
  memberId: string
  viewerId: string
  lang: Lang
  row?: Transfer
}) {
  const mine = viewerId === memberId
  const fromName = memberName(trip, memberId)
  const toName = row ? memberName(trip, row.to) : ""
  const who = mine ? t(lang, "you") : fromName
  const math = explainMemberBalance(trip, memberId)
  const payNet = math.confirmedSentByMe - math.confirmedReceivedByMe
  const net = math.netBalance
  const finalLine =
    net === 0
      ? t(lang, "mathSettled").replace("{amt}", peso(0))
      : net < 0
        ? (mine
            ? t(lang, "mathNetOweYou")
            : t(lang, "mathNetOweThem").replace("{name}", fromName)
          ).replace("{amt}", peso(Math.abs(net)))
        : (mine
            ? t(lang, "mathNetOwedToYou")
            : t(lang, "mathNetOwedToThem").replace("{name}", fromName)
          ).replace("{amt}", peso(net))

  return (
    <div className="w-full space-y-3 rounded-xl border border-border bg-background/70 p-3 font-mono text-xs">
      <div className="space-y-1.5">
        <p className="font-sans font-semibold">🧾 {t(lang, "mathReceipt")}</p>
        {math.lineItems.map((item) => {
          if (item.myShare > 0 && item.iPaid === 0) {
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2"
              >
                <span className="min-w-0 wrap-break-word">
                  {item.title} (
                  {t(lang, "mathPaidBy").replace("{name}", item.payerName)})
                </span>
                <span className="shrink-0 text-l3 tabular-nums">
                  {peso(-item.myShare)}
                </span>
              </div>
            )
          }
          if (item.iPaid > 0) {
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2"
              >
                <span className="min-w-0 wrap-break-word">
                  {item.title} (
                  {t(lang, "mathFronted")
                    .replace("{who}", who)
                    .replace("{paid}", peso(item.iPaid))
                    .replace("{share}", peso(item.myShare))}
                  )
                </span>
                <span className="shrink-0 text-l0 tabular-nums">
                  {signedPeso(item.netImpact)}
                </span>
              </div>
            )
          }
          if (item.isLibreForMe) {
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2"
              >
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
            <span className="min-w-0 wrap-break-word">
              ✅ {t(lang, "mathConfirmedPays")}
            </span>
            <span className="shrink-0 tabular-nums">{signedPeso(payNet)}</span>
          </div>
        ) : null}
      </div>
      <div className="space-y-1 border-t border-dashed border-border pt-2">
        <p className="font-sans font-semibold">🧮 {t(lang, "mathFormula")}</p>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 wrap-break-word">
            {t(lang, "mathConsumed").replace("{who}", who)}
          </span>
          <span className="shrink-0 tabular-nums">
            {peso(-math.totalMyConsumption)}
          </span>
        </div>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 wrap-break-word">
            {t(lang, "mathAbono").replace("{who}", who)}
          </span>
          <span className="shrink-0 text-l0 tabular-nums">
            {signedPeso(math.totalPaidByMe)}
          </span>
        </div>
        {math.confirmedSentByMe > 0 || math.confirmedReceivedByMe > 0 ? (
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 wrap-break-word">
              {t(lang, "mathConfirmed")}
            </span>
            <span className="shrink-0 tabular-nums">{signedPeso(payNet)}</span>
          </div>
        ) : null}
        <div className="flex items-start justify-between gap-2 font-semibold">
          <span className="min-w-0 wrap-break-word">{finalLine}</span>
        </div>
        {row && row.roundingDiff !== 0 ? (
          <p className="min-w-0 wrap-break-word">
            🪙{" "}
            {t(lang, "mathButalAdj")
              .replace("{diff}", signedPeso(row.roundingDiff))
              .replace("{amt}", peso(row.pay))}
          </p>
        ) : null}
      </div>
      {row ? (
        <div className="rounded-lg border border-primary/20 bg-primary/10 p-2.5 font-sans text-xs leading-relaxed">
          🦦💡{" "}
          {t(lang, "mathSmartSettle")
            .replaceAll("{creditor}", toName)
            .replace("{owed}", peso(balances(trip)[row.to] || 0))
            .replace("{raw}", String(math.rawPairwiseCount))
            .replace("{amt}", peso(row.pay))}
        </div>
      ) : null}
    </div>
  )
}

export function TripConsumptionSection({
  trip,
  viewerId,
  lang,
  settled,
}: {
  trip: Trip
  viewerId: string
  lang: Lang
  settled?: boolean
}) {
  const isSettled = settled ?? transfers(trip).length === 0
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  const activeExpandedId = touched ? expandedId : isSettled ? viewerId : null

  const involved = trip.members
    .map((member) => ({ member, math: explainMemberBalance(trip, member.id) }))
    .filter(
      ({ math }) =>
        math.lineItems.length > 0 ||
        math.confirmedSentByMe > 0 ||
        math.confirmedReceivedByMe > 0
    )
  const ordered = [
    ...involved.filter(({ member }) => member.id === viewerId),
    ...involved.filter(({ member }) => member.id !== viewerId),
  ]
  if (!ordered.length) return null

  return (
    <section className="flex w-full flex-col items-center gap-3">
      <SectionHeaderLabel
        className="px-2"
        label={`${t(lang, "consumptionTitle")} (${ordered.length})`}
      />
      <p className="w-full px-2 text-sm font-medium text-muted-foreground">
        {t(lang, "consumptionHint")}
      </p>
      <div className="flex w-full flex-col gap-2">
        {ordered.map(({ member, math }) => {
          const mine = member.id === viewerId
          const open = activeExpandedId === member.id
          const netTone =
            math.netBalance > 0
              ? "text-brand-strong"
              : math.netBalance < 0
                ? "text-destructive-strong"
                : "text-muted-foreground"
          return (
            <div
              key={member.id}
              className="w-full overflow-clip rounded-4xl bg-card"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => {
                  setTouched(true)
                  setExpandedId(
                    activeExpandedId === member.id ? null : member.id
                  )
                }}
                className="flex w-full items-center justify-between gap-3 p-5 text-left transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99] motion-reduce:active:scale-100"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-heading text-base font-bold text-foreground">
                    {mine ? t(lang, "you") : memberName(trip, member.id)}
                  </p>
                  <p className="text-sm font-medium text-muted-foreground">
                    {t(lang, "consumptionSummary")
                      .replace("{consumed}", peso(math.totalMyConsumption))
                      .replace("{abono}", peso(math.totalPaidByMe))}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={cn("text-sm font-bold tabular-nums", netTone)}
                  >
                    {signedPeso(math.netBalance)}
                  </span>
                  <ChevronDownIcon
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition",
                      open ? "rotate-180" : null
                    )}
                  />
                </div>
              </button>
              {open ? (
                <div className="px-4 pb-4">
                  <MemberConsumptionBreakdown
                    trip={trip}
                    memberId={member.id}
                    viewerId={viewerId}
                    lang={lang}
                  />
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}
