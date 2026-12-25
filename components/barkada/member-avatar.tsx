import { initial } from "@/lib/types"
import { cn } from "cn"

export function MemberAvatar({
  name,
  tone,
  className,
}: {
  name: string
  tone?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        "grid size-5 shrink-0 place-items-center overflow-hidden rounded-full bg-brand text-2xs font-bold text-brand-foreground",
        tone,
        className
      )}
      aria-hidden
    >
      {initial(name)}
    </span>
  )
}

export function MemberAvatarStack({
  members,
  className,
}: {
  members: { id: string; name: string; tone?: string }[]
  className?: string
}) {
  return (
    <span className={cn("flex items-center", className)} aria-hidden>
      {members.map((member, index) => (
        <MemberAvatar
          key={member.id}
          name={member.name}
          tone={member.tone}
          className={cn("size-8 border border-card text-xs", index > 0 && "-ml-3")}
        />
      ))}
    </span>
  )
}
