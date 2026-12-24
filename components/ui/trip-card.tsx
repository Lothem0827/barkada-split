import type { ComponentProps } from "react"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { DesignIcon } from "@/components/design-system/icons"
import { MemberCountBadge } from "@/components/ui/member-count-badge"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { TallyBadge, tallyBadgeVariants } from "@/components/ui/tally-badge"
import { TripCodeBadge } from "@/components/ui/trip-code-badge"
import { cn } from "cn"
import type { VariantProps } from "class-variance-authority"

type TripCardMember = {
  name: string
  src?: string
  toneIndex?: number
}

function TripCard({
  title,
  joinCode,
  members,
  memberCountLabel,
  badgeLabel,
  badgeVariant = "success",
  totalLabel,
  totalCents,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string
  joinCode: string
  members: TripCardMember[]
  memberCountLabel: string
  badgeLabel: string
  badgeVariant?: VariantProps<typeof tallyBadgeVariants>["variant"]
  totalLabel: string
  totalCents: number
}) {
  return (
    <div
      data-slot="trip-card"
      className={cn(
        "flex h-32 w-full flex-col overflow-clip rounded-4xl bg-background p-6",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between self-stretch">
        <div className="flex h-20 min-w-0 flex-col items-start justify-between">
          <div className="flex flex-col items-start justify-center gap-1 self-stretch">
            <p className="w-max max-w-full truncate text-center font-sans text-base leading-6 font-semibold text-text-heading">
              {title}
            </p>
            <TripCodeBadge
              variant="muted"
              text={joinCode}
              icon={
                <DesignIcon
                  name="link"
                  size="small"
                  className="size-4 text-text-subtitle [&_path]:fill-current"
                />
              }
            />
          </div>

          <div className="flex items-center gap-2.5 self-stretch">
            <div className="flex items-center -space-x-1.5">
              {members.map((member, index) => (
                <TallyAvatar
                  key={`${member.name}-${index}`}
                  name={member.name}
                  src={member.src}
                  toneIndex={member.toneIndex ?? index}
                  size="xs"
                  stroke
                  className="relative"
                  style={{ zIndex: members.length - index }}
                />
              ))}
            </div>
            <MemberCountBadge label={memberCountLabel} />
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end justify-between self-stretch">
          <TallyBadge variant={badgeVariant}>{badgeLabel}</TallyBadge>
          <div className="flex flex-col items-end justify-center">
            <p className="w-max font-sans text-xs leading-4 font-medium text-text-subtitle">
              {totalLabel}
            </p>
            <AmountDisplay cents={totalCents} size="default" />
          </div>
        </div>
      </div>
    </div>
  )
}

export { TripCard }
export type { TripCardMember }
