import { PaymentDirectionIndicator } from "@/components/ui/payment-direction-indicator"

export function PaymentDirection({ from, to }: { from: string; to: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      <p className="text-center text-base font-semibold text-foreground whitespace-nowrap">{from}</p>
      <PaymentDirectionIndicator />
      <p className="text-center text-base font-semibold text-foreground whitespace-nowrap">{to}</p>
    </div>
  )
}
