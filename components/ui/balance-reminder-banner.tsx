import type { ComponentProps } from "react"

import { ChipIconButton } from "@/components/ui/chip-icon-button"
import { InvitationMascotAvatar } from "@/components/ui/tally-avatar-compose"
import { cn } from "cn"

function BalanceReminderBanner({
  text,
  onAction,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  text: string
  onAction?: () => void
}) {
  return (
    <div
      data-slot="balance-reminder-banner"
      className={cn("flex w-full items-end gap-2", className)}
      {...props}
    >
      <InvitationMascotAvatar />
      <div className="flex min-w-0 flex-1 items-center justify-between overflow-clip rounded-t-4xl rounded-br-4xl rounded-bl-xl border border-surface-neutral bg-background p-6">
        <p className="min-w-0 flex-1 font-sans text-base leading-normal font-medium wrap-break-word whitespace-pre-wrap text-text-heading">
          {text}
        </p>
        <ChipIconButton
          variant="success"
          icon="settlement"
          className="-rotate-90"
          onClick={(event) => {
            event.stopPropagation()
            onAction?.()
          }}
        />
      </div>
    </div>
  )
}

export { BalanceReminderBanner }
