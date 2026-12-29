import type { ComponentProps, ReactNode } from "react"

import { QuickActionsCarousel } from "@/components/barkada/quick-actions-carousel"
import { DesignIcon, type DesignIconName } from "@/components/design-system/icons"
import { MemberCountBadge } from "@/components/ui/member-count-badge"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import type { TripCardMember } from "@/components/ui/trip-card"
import type { Lang } from "@/lib/types"
import { cn } from "cn"

type QuickActionBannerContent = {
  label?: string
  icon?: DesignIconName
  iconClassName?: string
  title: string
  members?: TripCardMember[]
  memberCountLabel?: string
  subtitle?: string
  action?: ReactNode
  /** Pager slider shown at the top-right of the card header. */
  indicator?: ReactNode
  /** Render only the content (no card background/radius) inside a shared card shell. */
  bare?: boolean
}

export type QuickActionBannerSlide = QuickActionBannerContent & { key: string }

type QuickActionBannerBaseProps = Omit<ComponentProps<"div">, "children" | "title"> & {
  lang?: Lang
}

type QuickActionBannerSingleProps = QuickActionBannerBaseProps &
  QuickActionBannerContent & { items?: never }

type QuickActionBannerMultiProps = QuickActionBannerBaseProps & {
  /** Multiple contents; renders one swipeable card with a pager slider. */
  items: QuickActionBannerSlide[]
  title?: never
}

function BannerContent({
  label,
  icon,
  iconClassName,
  title,
  members,
  memberCountLabel,
  subtitle,
  action,
  indicator,
  bare = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & QuickActionBannerContent) {
  const roster = members ?? []

  return (
    <div
      data-slot="quick-action-banner"
      className={cn(
        "flex w-full flex-col justify-between gap-4 overflow-clip p-6",
        bare ? "h-full" : "rounded-4xl border border-card-stroke bg-card",
        className
      )}
      {...props}
    >
      {label || icon || indicator ? (
        <div className="flex w-full items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            {icon ? (
              <DesignIcon
                name={icon}
                className={cn("size-4.5 shrink-0", iconClassName ?? "text-icon-nudge")}
              />
            ) : null}
            {label ? (
              <span className="font-sans text-base leading-6 font-medium text-text-subtitle">
                {label}
              </span>
            ) : null}
          </div>
          {indicator ? <div className="shrink-0">{indicator}</div> : null}
        </div>
      ) : null}

      <div className="flex w-full items-end justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <p className="font-sans text-base leading-6 font-medium whitespace-pre-wrap text-text-heading">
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
            <p className="font-sans text-xs leading-4 font-normal text-text-subtitle">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  )
}

function QuickActionBanner(props: QuickActionBannerSingleProps | QuickActionBannerMultiProps) {
  if (props.items) {
    return (
      <QuickActionsCarousel
        lang={props.lang ?? "en"}
        label={props["aria-label"] ?? "Quick actions"}
        items={props.items.map(({ key, ...slide }) => ({
          key,
          render: (indicator) => <BannerContent {...slide} indicator={indicator} bare />,
        }))}
      />
    )
  }

  return <BannerContent {...props} />
}

export { QuickActionBanner }
