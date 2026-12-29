import type { ComponentProps, ReactNode } from "react"

import { MemberAvatar } from "@/components/barkada/member-avatar"
import { Input } from "@/components/ui/input"
import { cn } from "cn"

export function MemberShareRow({
  name,
  tone,
  amountLabel,
  className,
}: {
  name: string
  tone?: string
  amountLabel: string
  className?: string
}) {
  return (
    <div className={cn("flex w-full items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-1.5">
        <MemberAvatar name={name} tone={tone} />
        <span className="truncate text-base font-semibold text-foreground">{name}</span>
      </div>
      <span className="shrink-0 font-heading text-base font-bold tabular-nums text-foreground">
        {amountLabel}
      </span>
    </div>
  )
}

export function MemberAmountRow({
  name,
  tone,
  leading,
  trailing,
  showInput = true,
  className,
  ...inputProps
}: {
  name: string
  tone?: string
  leading?: ReactNode
  trailing?: ReactNode
  showInput?: boolean
  className?: string
} & Omit<ComponentProps<typeof Input>, "className">) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-3xl bg-card px-4 py-3",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <MemberAvatar name={name} tone={tone} className="size-10 text-sm" />
        <span className="truncate text-base font-semibold text-foreground">{name}</span>
      </div>
      {showInput ? (
        <div className="flex shrink-0 items-center gap-2">
          <Input
            className={cn(
              "h-11 shrink-0 rounded-xl border-0 bg-muted px-3 text-right text-base font-semibold tabular-nums shadow-none",
              trailing ? "w-20" : "w-28"
            )}
            {...inputProps}
          />
          {trailing}
        </div>
      ) : (
        trailing
      )}
    </div>
  )
}
