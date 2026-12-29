import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { Amount } from "@/components/ui/amount"

const AMOUNT_TONES = ["primary", "error", "default"] as const

export function AmountPanel() {
  return (
    <Section
      id="amount"
      title="Amount"
      description="primary · error · default"
    >
      <StateRow label="tones">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            {AMOUNT_TONES.map((tone) => (
              <Sample key={tone} name="Amount">
                <Amount tone={tone}>₱191.67</Amount>
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
