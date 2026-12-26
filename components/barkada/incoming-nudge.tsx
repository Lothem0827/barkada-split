"use client"

import { BanknoteIcon, MegaphoneIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { daysOwed, fmtAgoFine, lvl, peso, transfers } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { hatianKeyForNudge, memberName, newestUnreadNudge } from "@/lib/types"
import { cn } from "cn"

const ACCENT = [
  "border-l0 bg-l0/15",
  "border-l1 bg-l1/15",
  "border-l2 bg-l2/15",
  "border-l3 bg-l3/15",
  "border-l4 bg-l4/15",
] as const

export function IncomingNudge({
  onPay,
}: {
  onPay: (focusKey: string) => void
}) {
  const { state, trip, now, resolveNudge } = useBarkada()
  if (!trip) return null
  const nudge = newestUnreadNudge(trip.nudges, state.as)
  if (!nudge) return null
  const { lang, as } = state
  const level = lvl(daysOwed(trip, as, now))
  const fromName = memberName(trip, nudge.from)

  const close = () => {
    const result = resolveNudge(nudge.id, "read")
    toast.add({ title: result.message, timeout: 1800 })
  }

  return (
    <section
      aria-label={t(lang, "incomingNudgeTitle").replace("{name}", memberName(trip, as))}
      className={cn(
        "flex flex-col gap-3 rounded-4xl border-2 border-brand border-l-8 p-4",
        ACCENT[level] ?? ACCENT[0]
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-icon-light-fill">
          <MegaphoneIcon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base font-bold wrap-break-word">
            {t(lang, "incomingNudgeTitle").replace("{name}", memberName(trip, as))}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(lang, "incomingNudgeFrom")
              .replace("{name}", fromName)
              .replace("{ago}", fmtAgoFine(nudge.ts, now, lang))}
          </p>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={t(lang, "nudgeClose")}
          className="shrink-0 text-muted-foreground"
          onClick={close}
        >
          <XIcon className="size-4" aria-hidden />
        </Button>
      </div>
      <p className="rounded-2xl rounded-tl-md border bg-background p-3 text-sm whitespace-pre-wrap wrap-break-word">
        {nudge.message}
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold text-brand-strong">
          {t(lang, "incomingNudgeHighlight").replace("{amt}", peso(nudge.amount))}
        </p>
        <Button
          type="button"
          size="cta"
          onClick={() => {
            close()
            onPay(hatianKeyForNudge(trip, nudge, transfers(trip)))
          }}
        >
          <BanknoteIcon data-icon="inline-start" />
          {t(lang, "nudgePay").replace("{amt}", peso(nudge.amount))}
        </Button>
      </div>
    </section>
  )
}
