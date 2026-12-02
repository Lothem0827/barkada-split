import { Sample, Section, StateRow } from "@/components/design-system/section"
import { PaymentDirectionIndicator } from "@/components/ui/payment-direction-indicator"

export function PaymentDirectionIndicatorPanel() {
  return (
    <Section
      id="payment-direction-indicator"
      title="Payment direction indicator"
      description="settle arrow pill"
    >
      <StateRow label="default">
        <Sample name="PaymentDirectionIndicator">
          <PaymentDirectionIndicator />
        </Sample>
      </StateRow>
    </Section>
  )
}
