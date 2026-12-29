import type { ComponentProps, ReactNode } from "react"

import { InvitationMascotAvatar } from "@/components/ui/tally-avatar-compose"
import { InviteLinkButton } from "@/components/ui/tally-button-compose"
import { cn } from "cn"

function PendingMembersBanner({
  text,
  className,
  onInvite,
  bare = false,
  indicator,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  text: string
  onInvite?: ComponentProps<typeof InviteLinkButton>["onClick"]
  /** Pager dots shown above the Invite button in the same right-hand column. */
  indicator?: ReactNode
  /** Render only the content (no card background/radius) inside a shared card shell. */
  bare?: boolean
}) {
  return (
    <div
      data-slot="pending-members-banner"
      className={cn(
        "flex w-full items-center justify-between gap-3 overflow-clip p-6",
        bare ? "h-full" : "rounded-4xl bg-card",
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-3">
        <InvitationMascotAvatar />
        <p className="min-w-0 font-heading text-base font-semibold leading-6 text-text-heading wrap-break-word whitespace-pre-wrap">
          {text}
        </p>
      </div>
      {indicator ? (
        <div className="flex shrink-0 flex-col items-end justify-between gap-3 self-stretch">
          {indicator}
          <InviteLinkButton className="shrink-0" onClick={onInvite} />
        </div>
      ) : (
        <InviteLinkButton className="shrink-0" onClick={onInvite} />
      )}
    </div>
  )
}

export { PendingMembersBanner }
