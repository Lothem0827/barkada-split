import type { ComponentProps, ReactNode } from "react"

import { TallyAvatar } from "@/components/ui/tally-avatar"
import { cn } from "cn"

function MemberAmountRow({
  name,
  value,
  selected = false,
  trailing,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  name: string
  value?: ReactNode
  selected?: boolean
  trailing?: ReactNode
}) {
  return (
    <div
      data-slot="member-amount-row"
      data-selected={selected ? "true" : undefined}
      className={cn(
        "flex w-full items-center gap-2 rounded-form-field border border-card-stroke bg-background p-3",
        selected && "border-stroke-selection bg-fill-focus-ring",
        className
      )}
      {...props}
    >
      <TallyAvatar name={name} size="default" />
      <p className="min-w-0 flex-1 truncate font-sans text-base leading-normal font-medium text-text-heading">
        {name}
      </p>
      {value ? (
        <div className="shrink-0 font-mono text-base leading-normal font-semibold text-text-heading">
          {value}
        </div>
      ) : null}
      {trailing}
    </div>
  )
}

export { MemberAmountRow }
