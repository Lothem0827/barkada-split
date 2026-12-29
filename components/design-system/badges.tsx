import { Sample, Section, StateRow } from "@/components/design-system/section"
import { Badge } from "@/components/ui/badge"
import { TallyBadge } from "@/components/ui/tally-badge"

const TALLY_BADGE_VARIANTS = ["success", "error", "warning", "neutral"] as const
const BADGE_VARIANTS = ["default", "secondary", "success", "owe", "owed", "treat", "share"] as const

export function BadgesPanel() {
  return (
    <Section id="badge" title="Badge" description="status variants">
      <StateRow label="variants">
        {TALLY_BADGE_VARIANTS.map((variant) => (
          <Sample key={variant} name="TallyBadge">
            <TallyBadge variant={variant}>Text</TallyBadge>
          </Sample>
        ))}
      </StateRow>
      <StateRow label="badge">
        {BADGE_VARIANTS.map((variant) => (
          <Sample key={variant} name="Badge">
            <Badge variant={variant}>{variant}</Badge>
          </Sample>
        ))}
      </StateRow>
    </Section>
  )
}
