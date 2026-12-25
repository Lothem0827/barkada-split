import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { InvitationMascotAvatar } from "@/components/ui/tally-avatar-compose"
import { TallyAvatar } from "@/components/ui/tally-avatar"

const TALLY_AVATAR_SIZES = ["xs", "sm", "md", "default", "lg"] as const
const NO_IMAGE_NAMES = ["Ana", "Bea", "Carl", "Dina", "Ema", "Hana", "Jade"] as const

export function AvatarsPanel() {
  return (
    <Section
      id="avatar"
      title="Avatar"
      description="xs · sm · md · default · lg × stroke · no image · compose"
    >
      <StateRow label="no stroke">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-3">
            {TALLY_AVATAR_SIZES.map((size) => (
              <Sample key={size} name="TallyAvatar">
                <TallyAvatar size={size} name="M" />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="stroke">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-3">
            {TALLY_AVATAR_SIZES.map((size) => (
              <Sample key={size} name="TallyAvatar">
                <TallyAvatar size={size} stroke name="M" />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="no image">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-3">
            {NO_IMAGE_NAMES.map((name, index) => (
              <Sample key={name} name="TallyAvatar">
                <TallyAvatar name={name} toneIndex={index} />
              </Sample>
            ))}
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="compose">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="InvitationMascotAvatar">
            <InvitationMascotAvatar />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
