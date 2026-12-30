import type { ReactNode } from "react"
import Image from "next/image"
import { BanknoteIcon } from "lucide-react"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { DesignIcon } from "@/components/design-system/icons"
import { PaymentDirection } from "@/components/barkada/payment-direction"
import { SulkMeter } from "@/components/barkada/sulk-meter"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { Lang } from "@/lib/types"

export type SettlementPortrait = "celebration" | "overdue" | "current"
export type SettlementCta = "confirm" | "markPaid" | "ivePaid" | "none"

const PORTRAIT_SRC: Record<SettlementPortrait, string> = {
  celebration: "/settle/celebration.png",
  overdue: "/settle/overdue.png",
  current: "/settle/current.png",
}

export function SettlementCard({
  lang,
  fromName,
  toName,
  subtitle,
  amountCents,
  portrait,
  days,
  sulkStartDays,
  sulkName,
  showSulk,
  cta,
  expanded,
  showNudge,
  payBusy,
  waitingText,
  undoLabel,
  onToggleExpand,
  onNudge,
  onConfirm,
  onMarkPaid,
  onUndo,
  children,
  className,
  cardRef,
}: {
  lang: Lang
  fromName: string
  toName: string
  subtitle: string
  amountCents: number
  portrait: SettlementPortrait
  days: number
  sulkStartDays?: number
  sulkName?: string
  showSulk?: boolean
  cta: SettlementCta
  expanded?: boolean
  showNudge?: boolean
  payBusy?: boolean
  waitingText?: string
  undoLabel?: string
  onToggleExpand?: () => void
  onNudge?: () => void
  onConfirm?: () => void
  onMarkPaid?: () => void
  onUndo?: () => void
  children?: ReactNode
  className?: string
  cardRef?: (node: HTMLElement | null) => void
}) {
  return (
    <div ref={cardRef} className={cn("flex w-full items-start gap-2", className)}>
      <div className="flex shrink-0 flex-col items-start justify-center gap-2">
        <div className="relative size-12 overflow-clip rounded-2xl bg-card">
          <Image
            src={PORTRAIT_SRC[portrait]}
            alt=""
            fill
            className="object-cover"
            sizes="48px"
          />
        </div>
        {showNudge ? (
          <button
            type="button"
            onClick={onNudge}
            className="flex size-12 flex-col items-center justify-center gap-0.5 overflow-clip rounded-2xl bg-brand/10 p-1 text-brand-muted transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:active:scale-100"
            aria-label={t(lang, "nudge")}
          >
            <DesignIcon
              name="nudge"
              size={16}
              className="size-4 [&_path]:fill-current"
              aria-hidden
            />
            <span className="text-center text-2xs font-bold">
              {t(lang, "nudge")}
            </span>
          </button>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-6 overflow-clip rounded-tl-xl rounded-tr-4xl rounded-br-4xl rounded-bl-4xl bg-card p-6">
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex min-w-0 flex-col items-start justify-center gap-2">
            <PaymentDirection from={fromName} to={toName} />
            {onToggleExpand ? (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={onToggleExpand}
                className="flex items-center justify-center gap-1 text-sm font-medium text-muted-foreground"
              >
                <span className="whitespace-nowrap">{subtitle}</span>
                <DesignIcon name="expandProfileMenu"
                  className={cn("size-4 shrink-0 transition", expanded ? "rotate-180" : null)}
                />
              </button>
            ) : (
              <p className="text-sm font-medium text-muted-foreground whitespace-nowrap">{subtitle}</p>
            )}
          </div>
          <AmountDisplay
            cents={amountCents}
            wholeClassName="text-lg"
            centsClassName="text-sm"
            className="shrink-0"
          />
        </div>

        {children}

        {showSulk ? (
          <SulkMeter variant="bar" days={days} lang={lang} name={sulkName ?? fromName} startDays={sulkStartDays} />
        ) : null}

        {cta === "confirm" && onConfirm ? (
          <Button
            type="button"
            size="cta"
            disabled={payBusy}
            onClick={onConfirm}
            className="w-full rounded-full bg-meter-others text-white hover:bg-meter-others/90"
          >
            <BanknoteIcon data-icon="inline-start" />
            {t(lang, "clickConfirmPayment")}
          </Button>
        ) : null}

        {cta === "ivePaid" && onMarkPaid ? (
          <Button
            type="button"
            size="cta"
            disabled={payBusy}
            onClick={onMarkPaid}
            className="w-full rounded-full"
          >
            <BanknoteIcon data-icon="inline-start" />
            {t(lang, "payInstallment")}
          </Button>
        ) : null}

        {cta === "markPaid" && onMarkPaid ? (
          <button
            type="button"
            disabled={payBusy}
            onClick={onMarkPaid}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl p-3 text-base font-semibold text-brand-muted disabled:opacity-50"
          >
            <BanknoteIcon className="size-4" />
            {t(lang, "markPaidBehalf")}
          </button>
        ) : null}

        {waitingText ? (
          <p className="w-full text-center text-sm font-medium text-muted-foreground">{waitingText}</p>
        ) : null}

        {onUndo ? (
          <button
            type="button"
            disabled={payBusy}
            onClick={onUndo}
            className="flex w-full items-center justify-center rounded-xl p-3 text-sm font-semibold text-muted-foreground disabled:opacity-50"
          >
            {undoLabel ?? t(lang, "cancel")}
          </button>
        ) : null}
      </div>
    </div>
  )
}
