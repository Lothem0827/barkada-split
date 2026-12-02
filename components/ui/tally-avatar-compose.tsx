import type { ComponentProps } from "react"

import { TallyAvatar } from "@/components/ui/tally-avatar"
import { cn } from "cn"

type ComposeAvatarProps = Omit<
  ComponentProps<typeof TallyAvatar>,
  "name" | "src" | "size" | "children"
>

function InvitationMascotAvatar({ className, ...props }: ComposeAvatarProps) {
  return (
    <TallyAvatar
      name="Tally"
      size="lg"
      src="/tally-mascot.png"
      className={cn("bg-mascot-peach", className)}
      {...props}
    />
  )
}

export { InvitationMascotAvatar }
