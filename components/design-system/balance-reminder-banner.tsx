"use client"

import { useState } from "react"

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
  const [settled, setSettled] = useState(false)

  return (
    <Section
      id="balance-reminder-banner"
      title="Balance reminder banner"
      description="avatar · chip-icon-button · settlement · success"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="BalanceReminderBanner" className="w-full">
            <BalanceReminderBanner
              text={SAMPLE}
              onAction={() => setSettled((value) => !value)}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">
            {settled ? "opened" : "idle"}
          </p>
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
