import type { ComponentProps, ReactNode } from "react"

import { DesignIcon, type DesignIconName } from "@/components/design-system/icons"
import { cn } from "cn"

function ExpenseField({
  icon,
  label,
  value,
  trailing,
  compact = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  icon?: DesignIconName
  label: string
  value?: ReactNode
  trailing?: ReactNode
  compact?: boolean
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      data-slot="expense-field"
      className={cn(
        "flex w-full items-center gap-3 border border-field-stroke bg-fill-subtle p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        compact ? "rounded-form-field-compact" : "rounded-form-field",
        className
      )}
      {...props}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          event.currentTarget.click()
        }
      }}
    >
      {icon ? (
        <DesignIcon name={icon} aria-hidden className="size-5 shrink-0 text-icon-sub" />
      ) : null}
      <span className="min-w-0 flex-1 font-sans text-base leading-normal font-medium text-text-heading">
        {label}
      </span>
      {value ? (
        <span className="flex min-w-0 items-center gap-2">{value}</span>
      ) : null}
      {trailing ?? (
        <DesignIcon
          name="expandProfileMenu"
          aria-hidden
          className="size-4 shrink-0 -rotate-90 text-icon-sub"
        />
      )}
    </div>
  )
}

export { ExpenseField }
