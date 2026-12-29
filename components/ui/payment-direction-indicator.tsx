import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"

function PaymentDirectionIndicator({
  className,
  ...props
}: ComponentProps<"span">) {
  return (
    <span
      data-slot="payment-direction-indicator"
      aria-hidden
      className={cn(
        "inline-flex h-4.5 w-6.5 shrink-0 items-center justify-center rounded-md bg-alert-success text-alert-success-foreground",
        className
      )}
      {...props}
    >
      <DesignIcon name="paymentDirection" size={16} className="size-4" />
    </span>
  )
}

export { PaymentDirectionIndicator }
