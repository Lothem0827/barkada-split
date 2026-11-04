import { AmountDisplay } from "@/components/barkada/amount-display"
import { PaymentDirection } from "@/components/barkada/payment-direction"
import { cn } from "@/lib/utils"

export function PaymentHistoryCard({
  fromName,
  toName,
  meta,
  amountCents,
  onClick,
  className,
}: {
  fromName: string
  toName: string
  meta: string
  amountCents: number
  onClick?: () => void
  className?: string
}) {
  const body = (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col items-start justify-center gap-2">
        <PaymentDirection from={fromName} to={toName} />
        <p className="text-sm font-medium text-muted-foreground whitespace-nowrap">{meta}</p>
      </div>
      <AmountDisplay
        cents={amountCents}
        wholeClassName="text-lg"
        centsClassName="text-sm"
        className="shrink-0"
      />
    </div>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "w-full overflow-clip rounded-4xl bg-card p-6 text-left transition active:scale-[0.99]",
          className
        )}
      >
        {body}
      </button>
    )
  }

  return (
    <div className={cn("w-full overflow-clip rounded-4xl bg-card p-6", className)}>{body}</div>
  )
}
