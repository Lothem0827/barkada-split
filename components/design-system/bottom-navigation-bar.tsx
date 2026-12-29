"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { BottomNavigationBar } from "@/components/ui/bottom-navigation-bar"
import type { TripTab } from "@/components/ui/trip-tab-navigation"

const TABS = ["expense", "settle", "friends"] as const

export function BottomNavigationBarPanel() {
  const [tab, setTab] = useState<TripTab>("expense")
  const [adds, setAdds] = useState(0)

  return (
    <Section
      id="bottom-navigation-bar"
      title="BottomNavigationBar"
      description="trip tabs · add expense · gap-3"
    >
      <InteractiveRow className="w-full">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex justify-center">
            <Sample name="BottomNavigationBar">
              <BottomNavigationBar
                value={tab}
                onValueChange={setTab}
                onAdd={() => setAdds((n) => n + 1)}
              />
            </Sample>
          </div>
          <p className="mt-2 text-2xs text-muted-foreground">
            tab: {tab} · adds: {adds}
          </p>
        </PreviewFrame>
      </InteractiveRow>
      {TABS.map((value) => (
        <StateRow key={value} label={value} className="w-full">
          <PreviewFrame className="border-0 bg-surface">
            <div className="flex justify-center">
              <Sample name="BottomNavigationBar">
                <BottomNavigationBar value={value} onAdd={() => undefined} />
              </Sample>
            </div>
          </PreviewFrame>
        </StateRow>
      ))}
    </Section>
  )
}
