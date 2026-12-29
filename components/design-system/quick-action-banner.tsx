"use client"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ChevronIconButton } from "@/components/ui/icon-button"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"

const SLIDES = [
  {
    key: "nudge",
    label: "Nudge",
    icon: "nudge",
    iconClassName: "text-icon-nudge",
    title: "Collect $300 debts\nacross 4 trips",
    subtitle: "Siargao Trip & Bantayan Escape",
    members: [{ name: "Ana" }, { name: "Ben" }, { name: "Cara" }, { name: "Dex" }],
    memberCountLabel: "4 friends",
  },
  {
    key: "approval",
    label: "Approval",
    icon: "review",
    iconClassName: "text-brand",
    title: "2 pending expenses\nwaiting for approval",
    subtitle: "Siargao Trip",
  },
  {
    key: "confirm",
    label: "Confirm",
    icon: "expenses",
    iconClassName: "text-brand",
    title: "Jigs marked “Jollibee”\n$500 as paid",
    subtitle: "Elyu Surf & Grill",
  },
] as const

function slideAction(label: string) {
  return (
    <ChevronIconButton
      size="lg"
      aria-label={`Open ${label}`}
      aria-expanded={undefined}
      className="-rotate-90"
    />
  )
}

export function QuickActionBannerPanel() {
  return (
    <Section
      id="quick-action-banner"
      title="Quick action banner"
      description="full-width card · swipeable contents · category header · pager slider · subtitle/avatars · action slot"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="QuickActionBanner" className="w-full">
            <QuickActionBanner
              lang="en"
              aria-label="Quick actions"
              items={SLIDES.map((slide) => ({
                key: slide.key,
                label: slide.label,
                icon: slide.icon,
                iconClassName: slide.iconClassName,
                title: slide.title,
                subtitle: "subtitle" in slide ? slide.subtitle : undefined,
                members: "members" in slide ? [...slide.members] : undefined,
                memberCountLabel:
                  "memberCountLabel" in slide ? slide.memberCountLabel : undefined,
                action: slideAction(slide.label),
              }))}
            />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      {SLIDES.map((slide) => (
        <StateRow key={slide.key} label={slide.key}>
          <PreviewFrame className="w-full max-w-md border-0 bg-surface">
            <Sample name="QuickActionBanner" className="w-full">
              <QuickActionBanner
                label={slide.label}
                icon={slide.icon}
                iconClassName={slide.iconClassName}
                title={slide.title}
                subtitle={"subtitle" in slide ? slide.subtitle : undefined}
                members={"members" in slide ? [...slide.members] : undefined}
                memberCountLabel={
                  "memberCountLabel" in slide ? slide.memberCountLabel : undefined
                }
                action={slideAction(slide.label)}
              />
            </Sample>
          </PreviewFrame>
        </StateRow>
      ))}
    </Section>
  )
}
