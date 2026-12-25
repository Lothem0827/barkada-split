"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
} from "@/components/design-system/section"
import { NotificationRow } from "@/components/ui/notification-row"

export function NotificationRowPanel() {
  const [nudged, setNudged] = useState(false)

  return (
    <Section
      id="notification-row"
      title="Notification row"
      description="success · xxs · no icon"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="NotificationRow" className="w-full">
            <NotificationRow
              title={"Mel owes $200\nin Bantayan Escape"}
              detail="Siargao Trip & Bantayan Escape"
              actionLabel={nudged ? "Nudged" : "Nudge"}
              onAction={() => setNudged(true)}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
    </Section>
  )
}
