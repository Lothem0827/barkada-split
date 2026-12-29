"use client"

import type { ReactNode } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { TallyButton } from "@/components/ui/tally-button"
import { peso } from "@/lib/calc"
import { cn } from "cn"

type SummaryShare = {
  id: string
  name: string
  cents: number
}

function ExpenseSummarySheet({
  title,
  amountCents,
  photos = [],
  payerName,
  methodLabel,
  shares,
  onDelete,
  onEdit,
  className,
  frontedByLabel = "Fronted by:",
  splitMethodLabel = "Split method",
  totalLabel = "Total Expense",
  editLabel = "Edit",
  deleteLabel = "Delete",
}: {
  title: string
  amountCents: number
  photos?: string[]
  payerName: string
  methodLabel: string
  shares: SummaryShare[]
  onDelete?: () => void
  onEdit?: () => void
  className?: string
  frontedByLabel?: string
  splitMethodLabel?: string
  totalLabel?: string
  editLabel?: string
  deleteLabel?: string
}) {
  const stacked = photos.length > 1

  return (
    <div
      data-slot="expense-summary-sheet"
      className={cn("flex w-full flex-col gap-6", className)}
    >
      <div className="flex flex-col items-center gap-5 py-8">
        <div className={cn("relative flex items-center justify-center", stacked ? "h-20 w-28" : "size-20")}>
          {(photos.length ? photos.slice(0, 3) : [""]).map((src, index) => (
            <span
              key={`${src}-${index}`}
              className={cn(
                "overflow-hidden rounded-form-field bg-fill-focus-ring",
                stacked
                  ? "absolute size-20"
                  : "size-20",
                stacked && index === 0 && "-translate-x-6 -rotate-6",
                stacked && index === 1 && "z-10",
                stacked && index === 2 && "translate-x-6 rotate-6"
              )}
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt="" className="size-full object-cover object-center" />
              ) : null}
            </span>
          ))}
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="font-sans text-5xl leading-none font-semibold tracking-tight text-brand-strong">
            {peso(amountCents)}
          </p>
          <p className="font-sans text-base leading-normal font-medium text-text-heading">
            {title}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 px-2">
        <SummaryLine label={frontedByLabel}>
          <span className="flex items-center gap-2">
            <TallyAvatar name={payerName} size="sm" />
            <span className="font-sans text-sm font-medium text-text-heading">{payerName}</span>
          </span>
        </SummaryLine>
        <SummaryLine label={splitMethodLabel}>
          <span className="font-sans text-sm font-medium text-text-heading">{methodLabel}</span>
        </SummaryLine>
        {shares.map((share) => (
          <SummaryLine
            key={share.id}
            label={
              <span className="flex items-center gap-2">
                <TallyAvatar name={share.name} size="sm" />
                {share.name}
              </span>
            }
          >
            <span className="font-mono text-sm font-semibold text-text-heading">
              {peso(share.cents)}
            </span>
          </SummaryLine>
        ))}
        <SummaryLine label={totalLabel}>
          <span className="font-mono text-sm font-semibold text-text-heading">
            {peso(amountCents)}
          </span>
        </SummaryLine>
      </div>

      <div className="flex items-center gap-2 px-4 pb-6">
        {onDelete ? (
          <TallyButton
            variant="neutral"
            size="lg"
            aria-label={deleteLabel}
            className="size-14 shrink-0 px-0"
            onClick={onDelete}
          >
            <DesignIcon name="delete" />
          </TallyButton>
        ) : null}
        {onEdit ? (
          <TallyButton
            variant="primary"
            size="lg"
            className="min-w-0 flex-1"
            onClick={onEdit}
          >
            <DesignIcon name="editExpense" />
            {editLabel}
          </TallyButton>
        ) : null}
      </div>
    </div>
  )
}

function SummaryLine({
  label,
  children,
}: {
  label: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 font-sans text-sm leading-normal font-medium text-text-subtitle">
        {label}
      </div>
      {children}
    </div>
  )
}

export { ExpenseSummarySheet }
