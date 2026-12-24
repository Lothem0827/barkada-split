import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { InvitationMascotAvatar } from "@/components/ui/tally-avatar-compose"
import { cn } from "cn"

function BalanceReminderBanner({
  text,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  text: string
}) {
  return (
    <div
      data-slot="balance-reminder-banner"
      className={cn("flex w-full items-end gap-2", className)}
      {...props}
    >
      <InvitationMascotAvatar />
      <div className="flex min-w-0 flex-1 items-center justify-between gap-10 rounded-tl-4xl rounded-tr-4xl rounded-br-4xl rounded-bl-lg bg-card p-6">
        <p className="min-w-0 flex-1 font-heading text-base leading-6 font-semibold wrap-break-word whitespace-pre-wrap text-brand-strong">
          {text}
        </p>
        <span
          className="inline-flex size-6 shrink-0 -rotate-90 items-center justify-center rounded-full bg-alert-success"
          aria-hidden
        >
          <DesignIcon
            name="settlement"
            size="small"
            className="size-4 [&_path]:fill-brand-strong"
          />
        </span>
      </div>
    </div>
  )
}

export { BalanceReminderBanner }
