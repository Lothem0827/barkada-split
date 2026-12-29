import { DesignIcon } from "@/components/design-system/icons"

import type { ComponentProps } from "react"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { Button } from "@/components/ui/button"
import { DropdownSelect } from "@/components/ui/dropdown-select"
import { cn } from "cn"

function amountTone(cents: number) {
  if (cents > 0) return "text-brand-strong"
  if (cents < 0) return "text-destructive-strong"
  return "text-text-heading"
}

function BalanceSummaryPanel({
  cents,
  settledPercent,
  unpaidLabel,
  label = "Overall owe",
  scopeLabel = "Across all trips",
  onSettle,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  cents: number
  settledPercent: number
  unpaidLabel: string
  label?: string
  scopeLabel?: string
  onSettle?: () => void
}) {
  const settled = Math.min(100, Math.max(0, settledPercent))
  const positive = cents > 0
  const negative = cents < 0

  return (
    <div
      data-slot="balance-summary-panel"
      className={cn(
        "flex w-full flex-col gap-4 rounded-4xl bg-card p-6",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between">
        <p className="text-lg leading-7 font-medium text-text-subtitle">
          {label}
        </p>
        <DropdownSelect label={scopeLabel} />
      </div>
      <AmountDisplay
        size="lg"
        variant={positive ? "positive" : negative ? "negative" : "default"}
        signed
        cents={cents}
      />
      <div className="flex flex-col gap-3">
        <div className="flex h-4 w-full gap-1">
          {settled > 0 ? (
            <div
              className={cn(
                "h-full rounded-sm",
                positive
                  ? "bg-button-primary"
                  : negative
                    ? "bg-meter-short"
                    : "bg-text-muted"
              )}
              style={{ width: `${settled}%` }}
            />
          ) : null}
          {settled < 100 ? (
            <div
              className={cn(
                "h-full min-w-0 flex-1 rounded-sm",
                positive
                  ? "bg-meter-pending"
                  : negative
                    ? "bg-text-error-muted"
                    : "bg-text-muted"
              )}
            />
          ) : null}
        </div>
        <div className="flex items-center justify-between">
          <p className={cn("text-sm leading-5 font-medium", amountTone(cents))}>
            {settled}% settled
          </p>
          <p className="text-sm leading-5 font-medium text-text-muted">
            {unpaidLabel}
          </p>
        </div>
      </div>
      {negative ? (
        <div className="flex items-center justify-center p-3">
          <Button
            type="button"
            variant="brandLink"
            className="h-auto min-h-0 gap-1.5 px-0 text-base"
            onClick={onSettle}
          >
            <DesignIcon name="settlement" className="size-3.5" data-icon="inline-start" />
            Settle balance now
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export { BalanceSummaryPanel }
