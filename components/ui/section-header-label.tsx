import type { ReactNode } from "react"

import { cn } from "cn"

function SectionHeaderLabel({
  label,
  action,
  swap = false,
  className,
}: {
  label: ReactNode
  action?: ReactNode
  swap?: boolean
  className?: string
}) {
  return (
    <div
      data-slot="section-header-label"
      data-swap={swap ? "" : undefined}
      className={cn(
        "flex w-full items-center justify-between px-2",
        swap && "flex-row-reverse",
        className
      )}
    >
      <div className="min-w-0 font-heading text-base leading-6 font-semibold wrap-break-word text-text-heading">
        {label}
      </div>
      {action}
    </div>
  )
}

export { SectionHeaderLabel }
