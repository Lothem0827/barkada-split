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
        "flex w-full items-center justify-between gap-2.5 px-2",
        "font-sans text-lg leading-normal font-medium text-text-heading",
        swap && "flex-row-reverse",
        className
      )}
    >
      <div className="min-w-0 grow font-sans text-lg leading-normal font-medium wrap-break-word text-text-heading">
        {label}
      </div>
      {action}
    </div>
  )
}

export { SectionHeaderLabel }
