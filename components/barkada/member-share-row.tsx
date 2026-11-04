import { MemberAvatar } from "@/components/barkada/member-avatar"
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
