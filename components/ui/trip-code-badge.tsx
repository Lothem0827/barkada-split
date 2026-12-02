import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import type { ComponentProps, ReactNode } from "react"

const tripCodeBadgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-sans text-xs font-semibold leading-4 tracking-code uppercase",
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
  icon,
  className,
  variant = "muted",
  ...props
}: Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof tripCodeBadgeVariants> & {
    text: string
    icon: ReactNode
  }) {
  return (
    <span
      data-slot="trip-code-badge"
      className={cn(tripCodeBadgeVariants({ variant, className }))}
      {...props}
    >
      <span
        className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-4"
        aria-hidden
      >
        {icon}
      </span>
      <span className="shrink-0 text-center whitespace-nowrap">{text}</span>
    </span>
  )
}

export { TripCodeBadge, tripCodeBadgeVariants }
