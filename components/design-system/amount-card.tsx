"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
} from "@/components/design-system/section"
import { AmountCard } from "@/components/ui/amount-card"

export function AmountCardPanel() {
  const [src, setSrc] = useState<string | undefined>()

  return (
    <Section id="amount-card" title="Amount card" description="photo · amount">
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="AmountCard" className="w-full">
            <AmountCard
              amount="₱191.67"
              label="How much? (₱)"
              src={src}
              onPhoto={() => setSrc("/expenses/burger.jpg")}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
    </Section>
  )
}
