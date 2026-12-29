import { DesignIcon } from "@/components/design-system/icons"

import type { ComponentProps } from "react"

import { cn } from "cn"

function DropdownSelect({
  label = "Across all trips",
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label?: string
}) {
  return (
    <button
      type={type}
      data-slot="dropdown-select"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-icon-light-fill py-1 pr-1.5 pl-2.5 backdrop-blur-trip-tab outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    >
      <span className="text-sm leading-5 font-semibold text-text-heading">{label}</span>
      <DesignIcon name="expandProfileMenu" className="size-4 text-text-subtitle" />
    </button>
  )
}

export { DropdownSelect }
