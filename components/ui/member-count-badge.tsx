import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"

function MemberCountBadge({
  label,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: string
}) {
  return (
    <div
      data-slot="member-count-badge"
      className={cn("flex items-center gap-1.5", className)}
      {...props}
    >
      <DesignIcon
        name="friends"
        size="small"
        aria-hidden
        className="size-4 shrink-0 text-text-subtitle [&_path]:fill-current"
      />
      <span className="shrink-0 font-sans text-xs leading-snug font-medium text-text-subtitle">
        {label}
      </span>
    </div>
  )
}

export { MemberCountBadge }
