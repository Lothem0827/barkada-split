import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import type { ComponentProps } from "react"

import { pesoParts } from "@/lib/calc"

const amountDisplayVariants = cva(
  "inline-flex items-center tabular-nums font-display font-semibold",
  {
    variants: {
      size: {
        lg: "gap-1",
        default: "",
        sm: "",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

const amountWholeVariants = cva("shrink-0", {
  variants: {
    size: {
      lg: "text-4xl leading-10",
      default: "text-lg leading-7",
      sm: "text-base leading-6",
    },
  },
  defaultVariants: {
    size: "default",
  },
})

const amountCentsVariants = cva("shrink-0 text-text-subtitle", {
  variants: {
    size: {
      lg: "text-2xl leading-8",
      default: "text-sm leading-5",
      sm: "text-xs leading-4",
    },
  },
  defaultVariants: {
    size: "default",
  },
})

function amountWholeTone(cents: number) {
  if (cents > 0) return "text-brand-strong"
  if (cents < 0) return "text-destructive-strong"
  return "text-text-heading"
}

function AmountDisplay({
  cents,
  size = "default",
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
      className={cn(amountDisplayVariants({ size, className }))}
      {...props}
    >
      <span className={cn(amountWholeVariants({ size }), amountWholeTone(cents), wholeClassName)}>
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
