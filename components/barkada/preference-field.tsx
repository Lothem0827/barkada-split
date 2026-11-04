import type { ReactNode } from "react"
import { cn } from "cn"

export function PreferenceField({
  label,
  labelEnd,
  trailing,
  prefix,
  children,
  footer,
  className,
  contentClassName,
}: {
  label: string
  labelEnd?: ReactNode
  trailing?: ReactNode
  prefix?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  className?: string
  contentClassName?: string
}) {
  const hasValue = children != null || prefix != null

  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-2 overflow-hidden rounded-3xl bg-card p-4",
        className
      )}
    >
      <div className="flex w-full min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-medium text-muted-foreground">{label}</p>
        <div className="flex shrink-0 items-center gap-2">
          {labelEnd}
          {trailing}
        </div>
      </div>
      {hasValue ? (
        <div className={cn("flex w-full min-w-0 items-center gap-2", contentClassName)}>
          {prefix}
          {children != null ? <div className="min-w-0 flex-1">{children}</div> : null}
        </div>
      ) : null}
      {footer ? <div className="w-full min-w-0">{footer}</div> : null}
    </div>
  )
}
