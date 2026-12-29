import type { VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { TallyAvatar, tallyAvatarVariants } from "@/components/ui/tally-avatar"
import { cn } from "cn"

type AvatarStackSize = NonNullable<
  VariantProps<typeof tallyAvatarVariants>["size"]
>

type AvatarStackItem = {
  id?: string
  name: string
  src?: string
  toneIndex?: number
}

type AvatarStackProps = Omit<ComponentProps<"div">, "children"> & {
  avatars: AvatarStackItem[]
  max?: number
  size?: AvatarStackSize
}

const overlapBySize: Record<AvatarStackSize, string> = {
  xs: "-space-x-1.5",
  sm: "-space-x-2",
  default: "-space-x-4",
  lg: "-space-x-4",
}

const overflowSizeBySize: Record<AvatarStackSize, string> = {
  xs: "size-4 text-3xs",
  sm: "size-5 text-2xs",
  default: "size-10 text-sm",
  lg: "size-12 text-base",
}

function AvatarStack({
  avatars,
  max = 4,
  size = "xs",
  className,
  ...props
}: AvatarStackProps) {
  const limit = Math.max(0, Math.floor(max))
  const visible = avatars.slice(0, limit)
  const overflow = avatars.length - visible.length

  return (
    <div
      data-slot="avatar-stack"
      data-size={size}
      role="group"
      aria-label={`${avatars.length} avatars`}
      className={cn("flex items-center", overlapBySize[size], className)}
      {...props}
    >
      {visible.map((avatar, index) => (
        <TallyAvatar
          key={avatar.id ?? `${avatar.name}-${index}`}
          name={avatar.name}
          src={avatar.src}
          toneIndex={avatar.toneIndex ?? index}
          size={size}
          stroke
          className="relative rounded-full"
          style={{ zIndex: index + 1 }}
        />
      ))}
      {overflow > 0 ? (
        <span
          data-slot="avatar-stack-overflow"
          aria-hidden
          className={cn(
            "relative inline-flex shrink-0 items-center justify-center rounded-full border border-background bg-muted font-sans font-bold text-muted-foreground select-none",
            overflowSizeBySize[size]
          )}
          style={{ zIndex: visible.length + 1 }}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  )
}

export { AvatarStack }
export type { AvatarStackItem, AvatarStackProps }
