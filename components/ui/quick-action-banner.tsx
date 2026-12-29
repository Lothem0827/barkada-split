import type { ComponentProps, ReactNode } from "react"

import { MemberCountBadge } from "@/components/ui/member-count-badge"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import type { TripCardMember } from "@/components/ui/trip-card"
import { cn } from "cn"

function QuickActionBanner({
  title,
  members,
  memberCountLabel,
  subtitle,
  action,
  indicator,
  bare = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string
  members?: TripCardMember[]
  memberCountLabel?: string
  subtitle?: string
  action?: ReactNode
  /** Pager dots shown above the action button in the same right-hand column. */
  indicator?: ReactNode
  /** Render only the content (no card background/radius) inside a shared card shell. */
  bare?: boolean
}) {
  const roster = members ?? []

  return (
    <div
      data-slot="quick-action-banner"
      className={cn(
        "flex w-full items-center justify-between gap-10 overflow-clip p-6",
        bare ? "h-full" : "rounded-4xl bg-background",
        className
      )}
      {...props}
    >
      <div
        className={cn(
          "flex min-w-0 flex-col items-start gap-4",
          bare ? "h-full self-stretch justify-between" : null
        )}
      >
        <p className="font-sans text-sm leading-5 font-semibold whitespace-pre-wrap text-text-heading">
          {title}
        </p>
        {roster.length ? (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center -space-x-1.5">
              {roster.map((member, index) => (
                <TallyAvatar
                  key={`${member.name}-${index}`}
                  name={member.name}
                  src={member.src}
                  toneIndex={member.toneIndex ?? index}
                  size="xs"
                  stroke
                  className="relative"
                  style={{ zIndex: roster.length - index }}
                />
              ))}
            </div>
            {memberCountLabel ? <MemberCountBadge label={memberCountLabel} /> : null}
          </div>
        ) : subtitle ? (
          <p className="font-sans text-xs leading-4 font-medium text-text-subtitle">{subtitle}</p>
        ) : null}
      </div>
      {indicator || action ? (
        <div
          className={cn(
            "flex shrink-0 flex-col items-end",
            indicator ? "gap-3 self-stretch justify-between" : null
          )}
        >
          {indicator}
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
    </div>
  )
}

export { QuickActionBanner }
