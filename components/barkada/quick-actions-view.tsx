"use client"

import { ViewTransition, useEffect } from "react"
import { useRouter } from "next/navigation"

import { useQuickActions } from "@/components/barkada/quick-actions"
import { TallyMascot } from "@/components/barkada/tally-mascot"
import { TallyHeader } from "@/components/ui/tally-header"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  HOME_TO_EXPENSE,
  SLIDE_FROM_RIGHT,
  SLIDE_TO_RIGHT,
} from "@/lib/view-transitions"

/** Full page list of every quick action, one card each. */
export function QuickActionsView() {
  const router = useRouter()
  const { state, openTrip } = useBarkada()
  const { lang, onboarded } = state

  useEffect(() => {
    if (!onboarded) router.replace("/onboarding")
  }, [onboarded, router])

  const cards = useQuickActions({
    onOpenTrip: (tripId, tab) => {
      openTrip(tripId, tab)
      router.push("/lakad/" + tripId, { transitionTypes: [HOME_TO_EXPENSE] })
    },
    onNudgeFocus: (tripId, focusKey) => {
      openTrip(tripId, "hatian")
      router.push("/lakad/" + tripId + "?focus=" + encodeURIComponent(focusKey), {
        transitionTypes: [HOME_TO_EXPENSE],
      })
    },
    onNudgeSummary: () => router.push("/nudges", { transitionTypes: [SLIDE_FROM_RIGHT] }),
    clampNudgeMessage: false,
  })

  function close() {
    router.replace("/", { transitionTypes: [SLIDE_TO_RIGHT] })
  }

  if (!onboarded) return null

  return (
    <ViewTransition
      enter={{ [SLIDE_FROM_RIGHT]: "side-page-enter", default: "none" }}
      exit={{ [SLIDE_TO_RIGHT]: "side-page-exit", default: "none" }}
      default="none"
    >
      <div className="flex min-h-dvh flex-col bg-surface">
        <TallyHeader
          variant="subtitle"
          title={t(lang, "homeQuickActions")}
          leftIcon="back"
          onHome={close}
          homeLabel={t(lang, "backShort")}
          hideRight
        />
        <main className="flex flex-1 flex-col gap-2 px-2 pb-24">
          {cards.length ? (
            cards.map((card) => (
              <div key={card.key} className="w-full">
                {card.render()}
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-4xl bg-card px-6 py-10 text-center">
              <TallyMascot size={48} className="rounded-2xl" />
              <p className="font-heading text-base font-bold text-foreground">
                {t(lang, "quickActionsEmptyTitle")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t(lang, "quickActionsEmptyBody")}
              </p>
            </div>
          )}
        </main>
      </div>
    </ViewTransition>
  )
}
