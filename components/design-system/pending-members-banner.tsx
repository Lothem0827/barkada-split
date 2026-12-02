import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { PendingMembersBanner } from "@/components/ui/pending-members-banner"

export function PendingMembersBannerPanel() {
  return (
    <Section
      id="pending-members-banner"
      title="Pending members banner"
      description="mascot · text · invite"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="PendingMembersBanner" className="w-full">
            <PendingMembersBanner text={"2 in the group\nhaven't joined yet!"} />
          </Sample>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="default">
        <PreviewFrame className="w-full max-w-md border-0 bg-surface">
          <Sample name="PendingMembersBanner" className="w-full">
            <PendingMembersBanner text={"2 in the group\nhaven't joined yet!"} />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
