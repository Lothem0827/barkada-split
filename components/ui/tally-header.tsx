import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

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
    unreadActivity?: number
  }

function TallyHeader({
  title,
  code,
  subtitle,
  variant = "code",
  onHome,
  onActivity: _onActivity,
  onSettings,
  onClose,
  onCodeClick,
  unreadActivity: _unreadActivity = 0,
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
        <IconButton icon="close" onClick={onClose} />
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
          <TripCodeBadge variant="dark" text={code} />
        </button>
      ) : (
        <TripCodeBadge variant="dark" text={code} />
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
      <IconButton icon="home" onClick={onHome} />
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center justify-center",
          variant === "code" ? "gap-2" : "gap-1"
        )}
      >
        <h1 className="w-full text-center font-sans text-lg leading-normal font-medium text-text-heading wrap-break-word">
          {title}
        </h1>
        {meta}
      </div>
      <IconButton icon="settings" onClick={onSettings} />
    </header>
  )
}

export { TallyHeader, tallyHeaderVariants }
