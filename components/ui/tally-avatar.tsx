import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { avatarToneAt, avatarToneForName } from "@/lib/avatar-tones"
import { initial } from "@/lib/types"
import { cn } from "cn"

const tallyAvatarVariants = cva(
  "inline-flex shrink-0 items-center justify-center overflow-hidden bg-brand font-sans font-extrabold text-brand-foreground select-none",
  {
    variants: {
      size: {
        xs: "size-4 rounded-full text-3xs",
        sm: "size-5 rounded-full text-2xs",
        md: "size-8 rounded-md text-sm",
        default: "size-10 rounded-xl text-sm",
        lg: "size-12 rounded-avatar text-base",
      },
      stroke: {
        true: "border border-background",
        false: "border-0",
      },
    },
    defaultVariants: {
      size: "default",
      stroke: false,
    },
  }
)

function TallyAvatar({
  name,
  src,
  toneIndex,
  size = "default",
  stroke = false,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof tallyAvatarVariants> & {
    name: string
    src?: string
    toneIndex?: number
  }) {
  return (
    <span
      data-slot="tally-avatar"
      data-size={size}
      data-stroke={stroke ? "true" : "false"}
      aria-hidden
      className={cn(
        tallyAvatarVariants({ size, stroke }),
        src ? null : toneIndex == null ? avatarToneForName(name) : avatarToneAt(toneIndex),
        className
      )}
      {...props}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="size-full object-cover object-center"
        />
      ) : (
        initial(name)
      )}
    </span>
  )
}

export { TallyAvatar, tallyAvatarVariants }
