"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { Header } from "@/components/ui/header"
import { IconButton } from "@/components/ui/icon-button"
import { TallyButton } from "@/components/ui/tally-button"

const LOOKS = ["badge", "none", "left"] as const
type Look = (typeof LOOKS)[number]

function HeaderDemo({
  look,
  onHome,
  onSettings,
  onBack,
  onMore,
  onClose,
}: {
  look: Look
  onHome?: () => void
  onSettings?: () => void
  onBack?: () => void
  onMore?: () => void
  onClose?: () => void
}) {
  if (look === "left") {
    return (
      <Header
        variant="left"
        title="Select pending expenses"
        subtitle="Tap items to approve, return, or delete"
        right={<IconButton icon="close" onClick={onClose} />}
      />
    )
  }

  if (look === "none") {
    return (
      <Header
        title="Trip Expenses"
        left={<IconButton icon="back" onClick={onBack} />}
        right={<IconButton icon="moreExpenseActions" onClick={onMore} />}
      />
    )
  }

  return (
    <Header
      title="Siargao Trip"
      code="SIAG-26"
      left={<IconButton icon="home" onClick={onHome} />}
      right={<IconButton icon="settings" onClick={onSettings} />}
    />
  )
}

export function HeaderPanel() {
  const [look, setLook] = useState<Look>("badge")
  const [last, setLast] = useState("none")

  return (
    <Section
      id="header"
      title="Header"
      description="center badge · center none · left"
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <div className="flex flex-wrap gap-2 px-4 pt-3">
            {LOOKS.map((item) => (
              <TallyButton
                key={item}
                size="xxs"
                variant={look === item ? "secondary" : "neutral"}
                icon={null}
                onClick={() => setLook(item)}
              >
                {item}
              </TallyButton>
            ))}
          </div>
          <Sample name="Header" className="w-full">
            <HeaderDemo
              look={look}
              onHome={() => setLast("home")}
              onSettings={() => setLast("settings")}
              onBack={() => setLast("back")}
              onMore={() => setLast("more")}
              onClose={() => setLast("close")}
            />
          </Sample>
          <p className="px-4 pb-2 text-2xs text-muted-foreground">
            last: {last}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="badge" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="Header" className="w-full">
            <HeaderDemo look="badge" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="none" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="Header" className="w-full">
            <HeaderDemo look="none" />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="left" className="w-full">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="Header" className="w-full">
            <HeaderDemo look="left" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
