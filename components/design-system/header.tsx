"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { TallyHeader } from "@/components/ui/tally-header"

export function HeaderPanel() {
  const [last, setLast] = useState("none")

  return (
    <Section
      id="header"
      title="Header"
      description="code · subtitle · sheet"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TallyHeader" className="w-full">
            <TallyHeader
              variant="code"
              title="Heading"
              code="SIAG-26"
              onHome={() => setLast("home")}
              onActivity={() => setLast("activity")}
              onSettings={() => setLast("settings")}
              onCodeClick={() => setLast("code")}
              unreadActivity={2}
            />
          </Sample>
          <p className="px-4 pb-2 text-2xs text-muted-foreground">
            last: {last}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="code" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TallyHeader" className="w-full">
            <TallyHeader variant="code" title="Heading" code="SIAG-26" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="subtitle" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TallyHeader" className="w-full">
            <TallyHeader
              variant="subtitle"
              title="Heading"
              subtitle="Subtext"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="expense" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TallyHeader" className="w-full">
            <TallyHeader
              variant="subtitle"
              title="Expense"
              subtitle="Subtext"
              leftIcon="back"
              rightIcon="delete"
              rightClassName="text-icon-error"
              homeLabel="Back"
              settingsLabel="Delete"
              onHome={() => setLast("back")}
              onSettings={() => setLast("delete")}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="sheet" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="TallyHeader" className="w-full">
            <TallyHeader variant="sheet" title="Heading" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
