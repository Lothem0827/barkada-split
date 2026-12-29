"use client"

import { useEffect } from "react"
import { ViewTransition } from "react"
import { useRouter } from "next/navigation"

import { NudgeButton } from "@/components/ui/tally-button-compose"
import { TallyMascot } from "@/components/barkada/tally-mascot"
import { TallyHeader } from "@/components/ui/tally-header"
import { peso } from "@/lib/calc"
import { owedByTrip } from "@/lib/home-dashboard"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  HOME_TO_EXPENSE,
  SLIDE_FROM_RIGHT,
  SLIDE_TO_RIGHT,
} from "@/lib/view-transitions"

/** Per-trip breakdown of everyone who owes the viewer, so each nudge has its own target. */
export function NudgesView() {
  const router = useRouter()
  const { state, openTrip } = useBarkada()
  const { lang, onboarded, lakads, profile, authUid, as } = state

  useEffect(() => {
    if (!onboarded) router.replace("/onboarding")
  }, [onboarded, router])

  if (!onboarded) return null

  const groups = owedByTrip(lakads, { authUid, profileName: profile.name, as })

  function openTripAt(tripId: string, focusKey?: string) {
    openTrip(tripId, "hatian")
    router.push(
      "/lakad/" + tripId + (focusKey ? "?focus=" + encodeURIComponent(focusKey) : ""),
      { transitionTypes: [HOME_TO_EXPENSE] }
    )
  }

  function close() {
    router.replace("/", { transitionTypes: [SLIDE_TO_RIGHT] })
  }

  return (
    <ViewTransition
      enter={{ [SLIDE_FROM_RIGHT]: "side-page-enter", default: "none" }}
      exit={{ [SLIDE_TO_RIGHT]: "side-page-exit", default: "none" }}
      default="none"
    >
      <div className="flex min-h-dvh flex-col bg-surface">
        <TallyHeader
          variant="subtitle"
          title={t(lang, "nudgesTitle")}
          subtitle={t(lang, "nudgesSubtitle")}
          leftIcon="back"
          onHome={close}
          homeLabel={t(lang, "backShort")}
          hideRight
        />
        <main className="flex flex-1 flex-col gap-4 px-2 pb-24">
          {groups.length ? (
            groups.map((group) => (
              <section
                key={group.tripId}
                className="flex w-full flex-col gap-2 rounded-4xl bg-card p-4"
              >
                <button
                  type="button"
                  onClick={() => openTripAt(group.tripId)}
                  className="flex w-full items-center justify-between gap-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-heading text-base font-bold text-foreground">
                      {group.tripName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t(lang, "tripOweSummary")
                        .replace("{n}", String(group.debtors.length))
                        .replace("{amt}", peso(group.totalOwedToMe))}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-brand-muted">
                    {t(lang, "nudgesOpenTrip")}
                  </span>
                </button>
                <div className="flex flex-col divide-y divide-border">
                  {group.debtors.map((debtor) => (
                    <div
                      key={debtor.fromId}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {debtor.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{peso(debtor.amount)}</p>
                      </div>
                      <NudgeButton
                        type="button"
                        aria-label={t(lang, "nudge").replace("{name}", debtor.name)}
                        onClick={() => openTripAt(group.tripId, debtor.focusKey)}
                      />
                    </div>
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-4xl bg-card px-6 py-10 text-center">
              <TallyMascot size={48} className="rounded-2xl" />
              <p className="font-heading text-base font-bold text-foreground">
                {t(lang, "nudgesEmptyTitle")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t(lang, "nudgesEmptyBody")}
              </p>
            </div>
          )}
        </main>
      </div>
    </ViewTransition>
  )
}
