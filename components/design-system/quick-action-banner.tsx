"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"

export function QuickActionBannerPanel() {
  const [opened, setOpened] = useState(false)

  return (
    <Section
      id="quick-action-banner"
      title="Quick action banner"
      description="chip-icon-button · neutral · chevronRight"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              kindLabel="Nudge"
              icon="nudge"
              iconClassName="text-icon-nudge"
              remainingCount={2}
              totalCount={4}
              title={"Collect $300 debts\nacross 4 trips"}
              subtitle="Siargao Trip & Bantayan Escape"
              onAction={() => setOpened((value) => !value)}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">
            {opened ? "opened" : "idle"}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="nudge">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              kindLabel="Nudge"
              icon="nudge"
              iconClassName="text-icon-nudge"
              remainingCount={2}
              totalCount={4}
              title={"Collect $300 debts\nacross 4 trips"}
              subtitle="Siargao Trip & Bantayan Escape"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="confirm">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              kindLabel="Confirm"
              icon="review"
              iconClassName="text-button-primary"
              remainingCount={4}
              totalCount={5}
              title={"Jigs marked “Jollibee”\n$500 as paid"}
              subtitle="Elyu Surf & Grill"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
