import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { BalanceReminderBanner } from "@/components/ui/balance-reminder-banner"

const SAMPLE = "Mel, Bayad muna tayo \nbago mag-seen zone!"

export function BalanceReminderBannerPanel() {
  return (
    <Section
      id="balance-reminder-banner"
      title="Balance reminder banner"
      description="mascot · line · settlement"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="BalanceReminderBanner" className="w-full">
            <BalanceReminderBanner text={SAMPLE} />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="default">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="BalanceReminderBanner" className="w-full">
            <BalanceReminderBanner text={SAMPLE} />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
