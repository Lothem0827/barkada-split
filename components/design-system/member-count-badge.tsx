import { Sample, Section, StateRow } from "@/components/design-system/section"
import { MemberCountBadge } from "@/components/ui/member-count-badge"

export function MemberCountBadgePanel() {
  return (
    <Section id="member-count-badge" title="Member count badge" description="friends icon · count">
      <StateRow label="default">
        <Sample name="MemberCountBadge">
          <MemberCountBadge label="4 friends" />
        </Sample>
      </StateRow>
    </Section>
  )
}
