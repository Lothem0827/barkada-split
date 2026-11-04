import { ArrowRightIcon } from "lucide-react"

export function PaymentDirection({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      <p className="text-center text-base font-semibold text-foreground whitespace-nowrap">{from}</p>
      <span className="inline-flex items-center justify-center rounded-lg bg-settle-arrow px-1.5 py-0.5">
        <ArrowRightIcon className="size-3.5 text-brand-muted" aria-hidden />
      </span>
      <p className="text-center text-base font-semibold text-foreground whitespace-nowrap">{to}</p>
    </div>
  )
}
