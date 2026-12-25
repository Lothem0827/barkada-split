import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import type { ComponentProps } from "react"

const tallyBadgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center rounded-md px-2 py-1 font-sans text-xs leading-snug font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        success: "bg-alert-success text-alert-success-foreground",
        error: "bg-alert-error text-alert-error-foreground",
        warning: "bg-alert-warning text-alert-warning-foreground",
        neutral: "bg-surface-neutral text-alert-neutral-foreground",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
)

function TallyBadge({
  className,
  variant = "neutral",
  ...props
}: ComponentProps<"span"> & VariantProps<typeof tallyBadgeVariants>) {
  return (
    <span
      data-slot="tally-badge"
      className={cn(tallyBadgeVariants({ variant, className }))}
      {...props}
    />
  )
}

export { TallyBadge, tallyBadgeVariants }
