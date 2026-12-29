import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"

import { cn } from "cn"

const amountVariants = cva(
  "font-sans text-5xl leading-none font-semibold tracking-tight",
  {
    variants: {
      tone: {
        default: "text-text-heading",
        primary: "text-button-primary",
        error: "text-destructive-strong",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  }
)

function Amount({
  tone = "default",
  className,
  ...props
}: ComponentProps<"p"> & VariantProps<typeof amountVariants>) {
  return (
    <p
      data-slot="amount"
      data-tone={tone}
      className={cn(amountVariants({ tone, className }))}
      {...props}
    />
  )
}

export { Amount, amountVariants }
