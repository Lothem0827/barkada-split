import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { DesignIcon, type DesignIconName } from "@/components/design-system/icons"
import { IconButton } from "@/components/ui/icon-button"
import { TripCodeBadge } from "@/components/ui/trip-code-badge"
import { cn } from "cn"

const tallyHeaderVariants = cva(
  "flex w-full items-center justify-between px-4 py-5",
  {
    variants: {
      variant: {
        code: "",
        subtitle: "",
        sheet: "",
      },
    },
    defaultVariants: {
      variant: "code",
    },
  }
)

type TallyHeaderProps = Omit<ComponentProps<"header">, "children" | "title"> &
  VariantProps<typeof tallyHeaderVariants> & {
    title: string
    code?: string
    subtitle?: string
    onHome?: () => void
    onActivity?: () => void
    onSettings?: () => void
    onClose?: () => void
    onCodeClick?: () => void
    homeLabel?: string
    activityLabel?: string
    settingsLabel?: string
    closeLabel?: string
    unreadActivity?: number
    leftIcon?: DesignIconName
    rightIcon?: DesignIconName
    hideRight?: boolean
    rightClassName?: string
  }

function TallyHeader({
  title,
  code,
  subtitle,
  variant = "code",
  onHome,
  onActivity,
  onSettings,
  onClose,
  onCodeClick,
  homeLabel = "Home",
  activityLabel = "Activity",
  settingsLabel = "Settings",
  closeLabel = "Close",
  unreadActivity = 0,
  leftIcon = "home",
  rightIcon = "settings",
  hideRight = false,
  rightClassName,
  className,
  ...props
}: TallyHeaderProps) {
  if (variant === "sheet") {
    return (
      <header
        data-slot="tally-header"
        data-variant={variant}
        className={cn(tallyHeaderVariants({ variant, className }))}
        {...props}
      >
        <h1 className="min-w-0 shrink font-heading text-2xl leading-7.5 font-semibold text-icon-dark-fill wrap-break-word">
          {title}
        </h1>
        <IconButton
          icon="close"
          aria-label={closeLabel}
          onClick={onClose}
        />
      </header>
    )
  }

  const meta =
    variant === "code" && code ? (
      onCodeClick ? (
        <button
          type="button"
          onClick={onCodeClick}
          className="inline-flex items-center justify-center"
        >
          <TripCodeBadge
            variant="dark"
            text={code}
            icon={<DesignIcon name="link" size={16} />}
          />
        </button>
      ) : (
        <TripCodeBadge
          variant="dark"
          text={code}
          icon={<DesignIcon name="link" size={16} />}
        />
      )
    ) : variant === "subtitle" && subtitle ? (
      <p className="w-max text-center font-sans text-base leading-6 text-text-subtitle">
        {subtitle}
      </p>
    ) : null

  return (
    <header
      data-slot="tally-header"
      data-variant={variant}
      className={cn(tallyHeaderVariants({ variant, className }))}
      {...props}
    >
      <IconButton icon={leftIcon} aria-label={homeLabel} onClick={onHome} />
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center justify-center",
          variant === "code" ? "gap-2" : "gap-1"
        )}
      >
        <h1 className="w-full text-center font-heading text-xl leading-7 font-semibold text-text-heading wrap-break-word">
          {title}
        </h1>
        {meta}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onActivity ? (
          <span className="relative">
            <IconButton
              icon="activity"
              aria-label={activityLabel}
              onClick={onActivity}
            />
            {unreadActivity > 0 ? (
              <span className="absolute -top-1 -right-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-2xs font-bold text-white">
                {unreadActivity}
              </span>
            ) : null}
          </span>
        ) : null}
        {hideRight ? (
          <span className="size-10 shrink-0" aria-hidden />
        ) : (
          <IconButton
            icon={rightIcon}
            aria-label={settingsLabel}
            onClick={onSettings}
            className={rightClassName}
          />
        )}
      </div>
    </header>
  )
}

export { TallyHeader, tallyHeaderVariants }
