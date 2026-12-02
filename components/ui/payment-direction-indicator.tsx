import type { ComponentProps } from "react"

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
      <svg
        viewBox="0 0 26 18"
        width={26}
        height={18}
        xmlns="http://www.w3.org/2000/svg"
        className="size-full overflow-visible"
      >
        <g transform="matrix(1 0 0 1 6 2)">
          <path
            transform="matrix(1 0 0 1 2.5 3.999)"
            d="M0.000 3.000C0.000 3.000 8.929 3.000 8.929 3.000C8.929 3.000 5.929 0.000 5.929 0.000M8.929 3.000C8.929 3.000 5.929 6.000 5.929 6.000"
            vectorEffect="non-scaling-stroke"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </span>
  )
}

export { PaymentDirectionIndicator }
