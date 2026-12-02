import { Sample, Section, StateRow } from "@/components/design-system/section"
import { ProfileMenuButton } from "@/components/ui/profile-menu-button"

export function ProfileMenuPanel() {
  return (
    <Section id="profile-menu" title="Profile menu" description="avatar initial + expand chevron">
      <StateRow label="default">
        <Sample name="ProfileMenuButton">
          <ProfileMenuButton initial="M" aria-label="Open profile menu" />
        </Sample>
      </StateRow>
    </Section>
  )
}
