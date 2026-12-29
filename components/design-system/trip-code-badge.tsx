import { DesignIcon } from "@/components/design-system/icons"

import { Sample, Section, StateRow } from "@/components/design-system/section"
import { TripCodeBadge } from "@/components/ui/trip-code-badge"

const TRIP_CODE_BADGE_VARIANTS = ["muted", "dark"] as const

export function TripCodeBadgePanel() {
  return (
    <Section id="trip-code-badge" title="Trip code badge" description="muted · dark">
      <StateRow label="variants">
        {TRIP_CODE_BADGE_VARIANTS.map((variant) => (
          <Sample key={variant} name="TripCodeBadge">
            <TripCodeBadge
              variant={variant}
              text="SIAG-26"
              icon={<DesignIcon name="link" />}
            />
          </Sample>
        ))}
      </StateRow>
    </Section>
  )
}
