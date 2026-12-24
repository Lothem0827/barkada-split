"use client"

import { useState } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { NudgeButton } from "@/components/ui/tally-button-compose"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { TallyButton } from "@/components/ui/tally-button"

const TITLE = "3 friends owe you \n$400 across 2 lakads"
const MEMBERS = [{ name: "Ana" }, { name: "Ben" }, { name: "Cara" }, { name: "Dex" }]

export function QuickActionBannerPanel() {
  const [pressed, setPressed] = useState(false)

  return (
    <Section
      id="quick-action-banner"
      title="Quick action banner"
      description="optional avatars · subtitle · action slot"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              title={TITLE}
              members={MEMBERS}
              memberCountLabel="4 friends"
              action={
                <NudgeButton
                  aria-pressed={pressed}
                  onClick={() => setPressed((value) => !value)}
                />
              }
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="nudge">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              title={TITLE}
              members={MEMBERS}
              memberCountLabel="4 friends"
              action={<NudgeButton />}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="confirm">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              title={"Jigs marked “Jollibee”\n$500 as paid"}
              subtitle="Elyu Surf & Grill"
              action={
                <TallyButton
                  variant="secondary"
                  size="sm"
                  icon={<DesignIcon name="expenses" />}
                >
                  Confirm
                </TallyButton>
              }
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="review">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              title={"2 pending expenses\nwaiting for approval"}
              subtitle="Siargao Trip"
              action={
                <TallyButton
                  variant="secondary"
                  size="sm"
                  icon={<DesignIcon name="review" />}
                >
                  Review
                </TallyButton>
              }
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
