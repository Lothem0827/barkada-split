import type { ComponentProps } from "react"

import {
  DesignIcon,
  type DesignIconName,
} from "@/components/design-system/icons"
import { ChipIconButton } from "@/components/ui/chip-icon-button"
import { cn } from "cn"

function remainingMeter(remainingCount: number, totalCount: number) {
  const total = Math.max(0, Math.round(totalCount))
  const remaining = Math.min(total, Math.max(0, Math.round(remainingCount)))
  const done = total - remaining
  return { total, remaining, done }
}

function QuickActionBanner({
  kindLabel,
  icon,
  iconClassName,
  remainingCount,
  totalCount,
  remainingLabel,
  title,
  subtitle,
  onAction,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  kindLabel: string
  icon: DesignIconName
  iconClassName?: string
  remainingCount: number
  totalCount: number
  remainingLabel?: string
  title: string
  subtitle: string
  onAction?: () => void
}) {
  const meter = remainingMeter(remainingCount, totalCount)
  const label =
    remainingLabel ?? `${meter.remaining} of ${meter.total} left`

  return (
    <div
      data-slot="quick-action-banner"
      className={cn(
        "flex w-full flex-col items-start justify-end gap-4 overflow-clip rounded-4xl border border-surface-neutral bg-background p-6",
        className
      )}
      {...props}
    >
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-2">
          <DesignIcon
            name={icon}
            aria-hidden
            className={cn(
              "size-4.5 shrink-0 [&_path:not([fill=none])]:fill-current [&_path[stroke]]:stroke-current",
              iconClassName
            )}
          />
          <p className="font-sans text-base leading-normal font-medium text-text-subtitle">
            {kindLabel}
          </p>
        </div>
        <div className="flex flex-col items-end justify-center gap-1">
          <p className="text-right font-sans text-xs leading-snug font-normal text-text-subtitle">
            {label}
          </p>
          {meter.total > 0 ? (
            <div className="flex items-center justify-end gap-1" aria-hidden>
              {Array.from({ length: meter.total }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "size-2 shrink-0 rounded-sm",
                    index < meter.done ? "bg-meter-brand" : "bg-meter-track"
                  )}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex w-full items-end justify-between">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="font-sans text-base leading-normal font-medium whitespace-pre-wrap text-text-heading">
            {title}
          </p>
          <p className="font-sans text-xs leading-snug font-normal text-text-subtitle">
            {subtitle}
          </p>
        </div>
        <ChipIconButton
          variant="neutral"
          icon="chevronRight"
          onClick={(event) => {
            event.stopPropagation()
            onAction?.()
          }}
        />
      </div>
    </div>
  )
}

export { QuickActionBanner }
