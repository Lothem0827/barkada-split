"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { BalanceHero } from "@/components/ui/balance-hero"

const TRIPS = [
  { id: "siargao", name: "Siargao Trip", netCents: 19167, totalCents: 480000 },
  { id: "elyu", name: "Elyu Trip", netCents: 4800, totalCents: 120000 },
  { id: "baguio", name: "Baguio Trip", netCents: -2050, totalCents: 80000 },
  { id: "bantayan", name: "Bantayan Escape", netCents: 3200, totalCents: 260000 },
  { id: "palawan", name: "Palawan Trip", netCents: -1500, totalCents: 90000 },
]

export function BalanceHeroPanel() {
  const [activeId, setActiveId] = useState("siargao")
  const active = TRIPS.find((trip) => trip.id === activeId) ?? TRIPS[0]

  return (
    <Section
      id="balance-hero"
      title="Balance hero"
      description="owed · owe · arc at 5+ trips"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-[402px] border-0 bg-surface">
          <Sample name="BalanceHero" className="w-full">
            <BalanceHero
              tripName={active.name}
              amountCents={19_167}
              settledPercent={20}
              trips={TRIPS}
              activeId={activeId}
              onSelectTrip={setActiveId}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="owed">
        <PreviewFrame className="w-full max-w-[402px] border-0 bg-surface">
          <Sample name="BalanceHero" className="w-full">
            <BalanceHero
              tripName="Siargao Trip"
              amountCents={19_167}
              settledPercent={20}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owed · 5 trips">
        <PreviewFrame className="w-full max-w-[402px] border-0 bg-surface">
          <Sample name="BalanceHero" className="w-full">
            <BalanceHero
              tripName="Siargao Trip"
              amountCents={19_167}
              settledPercent={20}
              trips={TRIPS}
              activeId="siargao"
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="owe">
        <PreviewFrame className="w-full max-w-[402px] border-0 bg-surface">
          <Sample name="BalanceHero" className="w-full">
            <BalanceHero
              status="owe"
              tripName="Siargao Trip"
              amountCents={2_050}
              settledPercent={20}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
