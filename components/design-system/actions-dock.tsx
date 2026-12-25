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
import { ActionsDock } from "@/components/ui/actions-dock"
import { TallyButton } from "@/components/ui/tally-button"

function JoinButton({ onClick }: { onClick?: () => void }) {
  return (
    <TallyButton
      variant="secondary"
      size="lg"
      icon={<DesignIcon name="qr" />}
      onClick={onClick}
    >
      Join with code
    </TallyButton>
  )
}

function AddTripButton({ onClick }: { onClick?: () => void }) {
  return (
    <TallyButton
      variant="primary"
      size="lg"
      icon={<DesignIcon name="plus" />}
      onClick={onClick}
    >
      Add new trip
    </TallyButton>
  )
}

function SaveExpenseButton() {
  return (
    <TallyButton variant="primary" size="lg" icon={<DesignIcon name="plus" />}>
      Save & approve expense
    </TallyButton>
  )
}

function ActionsDockClickDemo() {
  const [last, setLast] = useState("idle")

  return (
    <div className="flex w-full flex-col gap-2">
      <Sample name="ActionsDock" className="w-full">
        <ActionsDock>
          <JoinButton onClick={() => setLast("join")} />
          <AddTripButton onClick={() => setLast("add")} />
        </ActionsDock>
      </Sample>
      <p className="px-2 text-2xs text-muted-foreground">{last}</p>
    </div>
  )
}

export function ActionsDockPanel() {
  return (
    <Section
      id="actions-dock"
      title="Actions dock"
      description="1 button hugs · 2 buttons fill"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface p-0">
          <ActionsDockClickDemo />
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="two buttons">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface p-0">
          <Sample name="ActionsDock" className="w-full">
            <ActionsDock>
              <JoinButton />
              <AddTripButton />
            </ActionsDock>
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="one button">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface p-0">
          <Sample name="ActionsDock" className="w-full">
            <ActionsDock>
              <SaveExpenseButton />
            </ActionsDock>
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
