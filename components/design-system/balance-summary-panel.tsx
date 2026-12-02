import { BalanceSummaryPanel } from "@/components/ui/balance-summary-panel"
import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"

export function BalanceSummaryGallery() {
  return (
    <Section
      id="balance-summary-panel"
      title="Balance summary"
      description="positive · negative"
    >
      <StateRow label="positive" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="BalanceSummaryPanel" className="w-full">
            <BalanceSummaryPanel
              cents={19_167}
              settledPercent={20}
              unpaidLabel="3 unpaid items"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="negative" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="BalanceSummaryPanel" className="w-full">
            <BalanceSummaryPanel
              cents={-19_167}
              settledPercent={20}
              unpaidLabel="3 unpaid items"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
