"use client"

import { useState } from "react"

import { OdometerAmount } from "@/components/barkada/odometer-amount"
import { TallyButton } from "@/components/ui/tally-button"
import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"

const AMOUNT_SIZES = ["lg", "default", "sm"] as const

export function OdometerAmountPanel() {
  const [cents, setCents] = useState(1_582_849)

  return (
    <Section
      id="odometer-amount"
      title="Odometer amount"
      description="Amount that rolls digit by digit when the value changes. Used for the trip total."
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-4">
            <Sample name="OdometerAmount">
              <OdometerAmount size="lg" cents={cents} />
            </Sample>
            <div className="flex flex-wrap gap-2">
              <TallyButton type="button" size="sm" onClick={() => setCents((value) => value + 137_00)}>
                Add ₱137
              </TallyButton>
              <TallyButton
                type="button"
                size="sm"
                variant="neutral"
                onClick={() => setCents((value) => value - 250_00)}
              >
                Subtract ₱250
              </TallyButton>
              <TallyButton type="button" size="sm" variant="ghost" onClick={() => setCents(1_582_849)}>
                Reset
              </TallyButton>
            </div>
          </div>
        </PreviewFrame>
      </InteractiveRow>

      <StateRow label="sizes">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            {AMOUNT_SIZES.map((size) => (
              <Sample key={size} name="OdometerAmount">
                <OdometerAmount size={size} cents={19_167} />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>

      <StateRow label="with cents / negative">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-col items-start gap-5">
            <Sample name="OdometerAmount">
              <OdometerAmount size="lg" cents={-19_167} />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
