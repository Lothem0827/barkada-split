import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { AmountDisplay } from "@/components/barkada/amount-display"

const AMOUNT_SIZES = ["lg", "default", "sm"] as const

export function AmountDisplayPanel() {
  return (
    <Section
      id="amount-display"
      title="Amount display"
      description="lg · default · sm · hides .00 · shows cents when set · sign color"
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
      <StateRow label="sign">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            <Sample name="AmountDisplay">
              <AmountDisplay signed cents={10_000} />
            </Sample>
            <Sample name="AmountDisplay">
              <AmountDisplay signed cents={-19_167} />
            </Sample>
            <Sample name="AmountDisplay">
              <AmountDisplay cents={0} />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
