"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
} from "@/components/design-system/section"
import { MemberAmountRow } from "@/components/ui/member-amount-row"

export function MemberAmountRowPanel() {
  const [selected, setSelected] = useState(true)

  return (
    <Section id="member-amount-row" title="Member amount row" description="payer · share">
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="MemberAmountRow" className="w-full">
            <button type="button" className="w-full" onClick={() => setSelected((value) => !value)}>
              <MemberAmountRow name="Mel" value="₱95.83" selected={selected} />
            </button>
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
    </Section>
  )
}
