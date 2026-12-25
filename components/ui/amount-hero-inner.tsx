import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { DropdownSelect } from "@/components/ui/dropdown-select"
import { TallyButton } from "@/components/ui/tally-button"
import { peso } from "@/lib/calc"
import { cn } from "cn"

const VARIANT_LABEL = {
  total: "Total approved expense",
  owed: "You’re owed",
  owe: "You owe",
} as const

type AmountHeroInnerVariant = keyof typeof VARIANT_LABEL

function heroLabel(variant: AmountHeroInnerVariant, amountCents: number) {
  const abs = Math.abs(amountCents)
  if (variant === "owed") return `+${peso(abs)}`
  if (variant === "owe") return peso(-abs)
  return peso(abs)
}

function AmountHeroInner({
  variant = "total",
  amountCents,
  sideCents,
  settledPercent,
  settledCount,
  memberCount,
  onSelect,
  onAction,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  variant?: AmountHeroInnerVariant
  amountCents: number
  sideCents: number
  settledPercent: number
  settledCount: number
  memberCount: number
  onSelect?: () => void
  onAction?: () => void
}) {
  const settled = Math.min(100, Math.max(0, settledPercent))
  const isTotal = variant === "total"
  const actionLabel =
    variant === "owed"
      ? "Remind group"
      : variant === "owe"
        ? `Pay ${peso(Math.abs(amountCents))}`
        : "Settle balance"

  return (
    <div
      data-slot="amount-hero-inner"
      data-variant={variant}
      className={cn(
        "flex w-full flex-col items-start",
        isTotal ? "gap-3" : "gap-4",
        className
      )}
      {...props}
    >
      <DropdownSelect
        size="md"
        label={VARIANT_LABEL[variant]}
        onClick={onSelect}
      />
      <div
        className={cn(
          "flex w-full items-center justify-between",
          isTotal && "py-1"
        )}
      >
        <p
          className={cn(
            "font-sans text-5xl leading-none font-semibold tracking-tight",
            variant === "owed"
              ? "text-brand-strong"
              : variant === "owe"
                ? "text-destructive-strong"
                : "text-text-heading"
          )}
        >
          {heroLabel(variant, amountCents)}
        </p>
        <div className="flex h-amount-stack flex-col items-end justify-center gap-1">
          <p className="text-right font-sans text-xs leading-snug font-normal text-text-subtitle">
            {isTotal ? "You owed" : "Total expense"}
          </p>
          <p
            className={cn(
              "text-right font-sans text-lg leading-normal font-semibold",
              isTotal ? "text-destructive-strong" : "text-text-heading"
            )}
          >
            {peso(sideCents)}
          </p>
        </div>
      </div>
      <div className="flex w-full flex-col items-start gap-3">
        <div className="flex h-4 w-full items-start gap-1">
          {settled > 0 ? (
            <div
              className="h-full shrink-0 rounded-full bg-meter-brand"
              style={{ width: `${settled}%` }}
            />
          ) : null}
          {settled < 100 ? (
            <div className="h-full min-w-0 flex-1 rounded-full bg-meter-track" />
          ) : null}
        </div>
        <div className="flex w-full items-center justify-between">
          <p className="font-sans text-sm leading-normal font-medium text-text-heading">
            {settled}% settled
          </p>
          <p className="font-sans text-sm leading-normal font-medium text-text-subtitle">
            {settledCount} of {memberCount} settled
          </p>
        </div>
      </div>
      {actionLabel ? (
        <div className="flex w-full items-center justify-center p-3">
          <TallyButton
            variant="ghost"
            size="sm"
            icon={<DesignIcon name="settlement" />}
            className="h-auto px-0 py-0 text-base"
            onClick={onAction}
          >
            {actionLabel}
          </TallyButton>
        </div>
      ) : null}
    </div>
  )
}

export { AmountHeroInner, type AmountHeroInnerVariant }
