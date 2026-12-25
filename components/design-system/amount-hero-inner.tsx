"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { AmountHeroInner } from "@/components/ui/amount-hero-inner"

const METER = {
  settledPercent: 20,
  settledCount: 2,
  memberCount: 5,
} as const

export function AmountHeroInnerPanel() {
  const [selected, setSelected] = useState(0)
  const [acted, setActed] = useState(0)

  return (
    <Section
      id="amount-hero-inner"
      title="Amount hero inner"
      description="total · owed · owe"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AmountHeroInner" className="w-full">
            <AmountHeroInner
              variant="owed"
              amountCents={1_000}
              sideCents={19_167}
              {...METER}
              onSelect={() => setSelected((count) => count + 1)}
              onAction={() => setActed((count) => count + 1)}
            />
          </Sample>
          <p className="px-2 pt-2 text-2xs text-muted-foreground">
            select: {selected} · action: {acted}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="total">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AmountHeroInner" className="w-full">
            <AmountHeroInner
              variant="total"
              amountCents={19_167}
              sideCents={-1_000}
              {...METER}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owed">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AmountHeroInner" className="w-full">
            <AmountHeroInner
              variant="owed"
              amountCents={1_000}
              sideCents={19_167}
              {...METER}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owe">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AmountHeroInner" className="w-full">
            <AmountHeroInner
              variant="owe"
              amountCents={-1_000}
              sideCents={19_167}
              {...METER}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
