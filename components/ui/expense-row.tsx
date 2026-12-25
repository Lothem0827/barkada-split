import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { TallyButton } from "@/components/ui/tally-button"
import { cn } from "cn"

function ExpenseRow({
  title,
  detail,
  amount,
  src,
  pending = false,
  selectable = false,
  selected = false,
  rejectLabel = "Reject",
  approveLabel = "Approve",
  onApprove,
  onReject,
  onSelect,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string
  detail: string
  amount: string
  src?: string
  pending?: boolean
  selectable?: boolean
  selected?: boolean
  rejectLabel?: string
  approveLabel?: string
  onApprove?: () => void
  onReject?: () => void
  onSelect?: () => void
}) {
  const actions = pending && onApprove && onReject

  return (
    <div
      data-slot="expense-row"
      data-pending={pending ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      className={cn(
        "flex w-full flex-col items-start rounded-4xl border border-card-stroke bg-background p-4",
        actions ? "gap-4" : "gap-8",
        selected && "border-stroke-selection bg-fill-focus-ring",
        className
      )}
      {...props}
    >
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {selectable ? (
            <button
              type="button"
              aria-pressed={selected}
              aria-label={title}
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border",
                selected
                  ? "border-button-primary bg-button-primary text-white"
                  : "border-divider-light bg-background"
              )}
              onClick={(event) => {
                event.stopPropagation()
                onSelect?.()
              }}
            >
              {selected ? (
                <DesignIcon name="selected" aria-hidden className="size-3" />
              ) : null}
            </button>
          ) : null}
          <span className="relative size-12 shrink-0 overflow-hidden rounded-icon-button bg-fill-focus-ring">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt=""
                className="size-full object-cover object-center"
              />
            ) : null}
          </span>
          <div className="flex min-w-0 flex-col items-start justify-center gap-1">
            <p className="font-sans text-base leading-normal font-medium text-text-heading">
              {title}
            </p>
            <p className="font-sans text-xs leading-snug font-normal text-text-subtitle">
              {detail}
            </p>
          </div>
        </div>
        <p className="shrink-0 font-sans text-lg leading-normal font-semibold text-text-heading">
          {amount}
        </p>
      </div>
      {actions ? (
        <div className="flex w-full items-start gap-2">
          <TallyButton
            variant="neutral"
            size="md"
            className="min-w-0 flex-1"
            icon={
              <DesignIcon
                name="reset"
                aria-hidden
                className="size-3.5 rotate-180"
              />
            }
            onClick={(event) => {
              event.stopPropagation()
              onReject()
            }}
          >
            {rejectLabel}
          </TallyButton>
          <TallyButton
            variant="success"
            size="md"
            className="min-w-0 flex-1"
            icon={<DesignIcon name="review" aria-hidden className="size-3.5" />}
            onClick={(event) => {
              event.stopPropagation()
              onApprove()
            }}
          >
            {approveLabel}
          </TallyButton>
        </div>
      ) : null}
    </div>
  )
}

export { ExpenseRow }
