import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { AmountDisplay } from "@/components/barkada/amount-display"

const AMOUNT_SIZES = ["lg", "default", "sm"] as const
const AMOUNT_VARIANTS = ["default", "positive", "negative"] as const

export function AmountDisplayPanel() {
  return (
    <Section
      id="amount-display"
      title="Amount display"
      description="lg · default · sm · default · positive · negative · cents inherit color"
    >
      <StateRow label="whole (.00 hidden)">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            {AMOUNT_SIZES.map((size) => (
              <Sample key={size} name="AmountDisplay">
                <AmountDisplay size={size} cents={10_000} />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="with cents (.11)">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            {AMOUNT_SIZES.map((size) => (
              <Sample key={size} name="AmountDisplay">
                <AmountDisplay size={size} cents={19_167} />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="color variants">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            {AMOUNT_VARIANTS.map((variant) => (
              <Sample key={variant} name="AmountDisplay">
                <AmountDisplay
                  variant={variant}
                  signed
                  cents={variant === "negative" ? -19_167 : 19_167}
                />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
