import type { ComponentProps } from "react"

import { TallyButton } from "@/components/ui/tally-button"
import { cn } from "cn"

function NotificationRow({
  title,
  detail,
  actionLabel = "Nudge",
  onAction,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string
  detail: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div
      data-slot="notification-row"
      className={cn(
        "flex w-full flex-col items-start justify-end overflow-clip rounded-4xl border border-surface-neutral bg-background p-6",
        className
      )}
      {...props}
    >
      <div className="flex w-full items-end justify-between">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="font-sans text-base leading-normal font-medium whitespace-pre-wrap text-text-heading">
            {title}
          </p>
          <p className="font-sans text-xs leading-snug font-normal text-text-subtitle">
            {detail}
          </p>
        </div>
        <TallyButton
          variant="success"
          size="xxs"
          icon={null}
          onClick={(event) => {
            event.stopPropagation()
            onAction?.()
          }}
        >
          {actionLabel}
        </TallyButton>
      </div>
    </div>
  )
}

export { NotificationRow }
