import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"

const tripCodeBadgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-sans text-xs font-semibold leading-snug tracking-code uppercase [&_svg]:size-4 [&_svg_path]:fill-current",
  {
    variants: {
      variant: {
        muted: "text-text-subtitle",
        dark: "text-text-heading",
      },
    },
    defaultVariants: {
      variant: "muted",
    },
  }
)

function TripCodeBadge({
  text,
  className,
  variant = "muted",
  ...props
}: Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof tripCodeBadgeVariants> & {
    text: string
  }) {
  return (
    <span
      data-slot="trip-code-badge"
      className={cn(tripCodeBadgeVariants({ variant, className }))}
      {...props}
    >
      <span
        className="inline-flex size-4 shrink-0 items-center justify-center"
        aria-hidden
      >
        <DesignIcon name="link" size="small" />
      </span>
      <span className="shrink-0 text-center whitespace-nowrap">{text}</span>
    </span>
  )
}

export { TripCodeBadge, tripCodeBadgeVariants }
