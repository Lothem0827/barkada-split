"use client"

import { useState } from "react"

import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { MemberAvatarStack } from "@/components/barkada/member-avatar"
import { MemberAmountRow } from "@/components/barkada/member-share-row"
import { avatarToneAt } from "@/lib/avatar-tones"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AvatarStack } from "@/components/ui/avatar-stack"
import { InvitationMascotAvatar } from "@/components/ui/tally-avatar-compose"
import { TallyAvatar } from "@/components/ui/tally-avatar"

const AVATAR_SIZES = ["sm", "default", "lg"] as const
const TALLY_AVATAR_SIZES = ["xs", "sm", "default", "lg"] as const
const NO_IMAGE_NAMES = ["Ana", "Bea", "Carl", "Dina", "Ema", "Hana", "Jade"] as const

export function AvatarsPanel() {
  const [melAmount, setMelAmount] = useState("95.83")
  const [palsAmount, setPalsAmount] = useState("95.83")

  return (
    <Section
      id="avatar"
      title="Avatar"
      description="xs · sm · default · lg × stroke · no image · compose · stack · amount row"
    >
      <InteractiveRow>
        <PreviewFrame className="w-full border-0 bg-surface">
          <div className="flex w-full flex-col gap-2">
            <Sample name="MemberAmountRow" className="w-full">
              <MemberAmountRow
                name="Mel"
                tone={avatarToneAt(0)}
                inputMode="decimal"
                value={melAmount}
                placeholder="0.00"
                aria-label="Mel"
                onChange={(event) => setMelAmount(event.target.value)}
              />
            </Sample>
            <Sample name="MemberAmountRow" className="w-full">
              <MemberAmountRow
                name="Pals"
                tone={avatarToneAt(1)}
                inputMode="decimal"
                value={palsAmount}
                placeholder="0.00"
                aria-label="Pals"
                onChange={(event) => setPalsAmount(event.target.value)}
              />
            </Sample>
          </div>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="avatar · sizes">
        {AVATAR_SIZES.map((size) => (
          <Sample key={size} name="Avatar">
            <Avatar size={size}>
              <AvatarFallback>SM</AvatarFallback>
            </Avatar>
          </Sample>
        ))}
      </StateRow>
      <StateRow label="avatar · fallback">
        <Sample name="Avatar">
          <Avatar>
            <AvatarFallback>C</AvatarFallback>
          </Avatar>
        </Sample>
        <Sample name="Avatar">
          <Avatar size="lg">
            <AvatarFallback>ML</AvatarFallback>
          </Avatar>
        </Sample>
      </StateRow>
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
      <StateRow label="avatar stack">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="AvatarStack">
            <AvatarStack
              avatars={NO_IMAGE_NAMES.map((name) => ({ name }))}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
      <StateRow label="stack">
        <PreviewFrame className="border-0 bg-card">
          <Sample name="MemberAvatarStack">
            <MemberAvatarStack
              members={[
                { id: "mel", name: "Mel", tone: avatarToneAt(0) },
                { id: "carl", name: "Carl", tone: avatarToneAt(1) },
                { id: "pals", name: "Pals", tone: avatarToneAt(2) },
              ]}
            />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
