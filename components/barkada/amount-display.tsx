import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import type { ComponentProps } from "react"

import { pesoParts } from "@/lib/calc"

const amountDisplayVariants = cva(
  "inline-flex items-center font-display font-semibold tabular-nums",
  {
    variants: {
      size: {
        lg: "gap-1",
        default: "",
        sm: "",
      },
      variant: {
        default: "text-text-heading",
        positive: "text-brand-strong",
        negative: "text-destructive-strong",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  }
)

const amountWholeVariants = cva("shrink-0", {
  variants: {
    size: {
      lg: "text-4xl leading-10 tracking-tighter",
      default: "text-lg leading-7 tracking-tighter",
      sm: "text-base leading-6 tracking-tighter",
    },
  },
  defaultVariants: {
    size: "default",
  },
})

const amountCentsVariants = cva("shrink-0", {
  variants: {
    size: {
      lg: "text-2xl leading-8 tracking-tighter",
      default: "text-sm leading-5 tracking-tighter",
      sm: "text-xs leading-4 tracking-tighter",
    },
  },
  defaultVariants: {
    size: "default",
  },
})

function AmountDisplay({
  cents,
  size = "default",
  variant = "default",
  signed = false,
  showZeroCents = false,
  wholeClassName,
  centsClassName,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> &
  VariantProps<typeof amountDisplayVariants> & {
    cents: number
    signed?: boolean
    showZeroCents?: boolean
    wholeClassName?: string
    centsClassName?: string
  }) {
  const parts = pesoParts(cents)
  const centsText = parts.cents || (showZeroCents ? ".00" : "")
  return (
    <span
      data-slot="amount-display"
      className={cn(amountDisplayVariants({ size, variant, className }))}
      {...props}
    >
      <span className={cn(amountWholeVariants({ size }), wholeClassName)}>
        {signed && cents > 0 ? "+" : null}
        {parts.sign}
        {parts.whole}
      </span>
      {centsText ? (
        <span className={cn(amountCentsVariants({ size }), centsClassName)}>
          {centsText}
        </span>
      ) : null}
    </span>
  )
}

export {
  AmountDisplay,
  amountCentsVariants,
  amountDisplayVariants,
  amountWholeVariants,
}
