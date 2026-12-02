import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { PaymentDirection } from "@/components/barkada/payment-direction"
import { DetailsAccordion } from "@/components/ui/details-accordion"
import { cn } from "cn"

const admissionExpenseCardVariants = cva("flex w-full items-center justify-between", {
  variants: {
    variant: {
      wrapper: "rounded-4xl bg-background p-6",
      "no-wrapper": "",
    },
  },
  defaultVariants: {
    variant: "wrapper",
  },
})

function AdmissionExpenseCard({
  from,
  to,
  detail,
  cents,
  open = false,
  onDetailClick,
  variant = "wrapper",
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> &
  VariantProps<typeof admissionExpenseCardVariants> & {
    from: string
    to: string
    detail: string
    cents: number
    open?: boolean
    onDetailClick?: () => void
  }) {
  return (
    <div
      data-slot="admission-expense-card"
      className={cn(admissionExpenseCardVariants({ variant }), className)}
      {...props}
    >
      <div className="flex flex-col items-start justify-center gap-2">
        <PaymentDirection from={from} to={to} />
        <DetailsAccordion text={detail} open={open} onClick={onDetailClick} />
      </div>
      <AmountDisplay cents={cents} size="default" />
    </div>
  )
}

export { AdmissionExpenseCard, admissionExpenseCardVariants }
