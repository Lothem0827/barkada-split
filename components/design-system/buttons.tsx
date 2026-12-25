"use client"

import { useState } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import {
  InteractiveRow,
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import {
  IconButton,
  MoreExpenseActionsButton,
} from "@/components/ui/icon-button"
import { AmountDisplay } from "@/components/barkada/amount-display"
import { TallyButton } from "@/components/ui/tally-button"
import {
  AddExpenseButton,
  AddFriendsButton,
  ConfirmPaymentButton,
  InviteLinkButton,
  MarkPaidOnBehalfButton,
  NudgeButton,
  SettleBalanceButton,
  TripFilterButton,
} from "@/components/ui/tally-button-compose"

const TALLY_BUTTON_VARIANTS = [
  "primary",
  "secondary",
  "neutral",
  "success",
  "ghost",
  "outline",
  "destructive",
] as const

const TALLY_BUTTON_SIZES = ["xxs", "sm", "md", "lg"] as const

function IconButtonClickDemo() {
  const [count, setCount] = useState(0)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Sample name="IconButton">
        <IconButton
          icon="home"
          onClick={() => setCount((value) => value + 1)}
        />
      </Sample>
      <p className="text-2xs text-muted-foreground">clicks: {count}</p>
    </div>
  )
}

function TallyButtonClickDemo() {
  const [count, setCount] = useState(0)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Sample name="TallyButton">
        <TallyButton
          variant="primary"
          size="lg"
          icon={<DesignIcon name="plus" />}
          onClick={() => setCount((value) => value + 1)}
        >
          Add new trip
        </TallyButton>
      </Sample>
      <p className="text-2xs text-muted-foreground">clicks: {count}</p>
    </div>
  )
}

export function ButtonsPanel() {
  return (
    <Section
      id="button"
      title="Button"
      description="variants × sizes + disabled"
    >
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <TallyButtonClickDemo />
        </PreviewFrame>
      </InteractiveRow>
      {TALLY_BUTTON_VARIANTS.map((variant) => (
        <StateRow key={variant} label={variant}>
          {TALLY_BUTTON_SIZES.map((size) => (
            <Sample key={size} name="TallyButton">
              <TallyButton
                variant={variant}
                size={size}
                icon={<DesignIcon name="plus" />}
              >
                Text
              </TallyButton>
            </Sample>
          ))}
        </StateRow>
      ))}
      <StateRow label="icon right">
        {TALLY_BUTTON_SIZES.map((size) => (
          <Sample key={size} name="TallyButton">
            <TallyButton
              variant="neutral"
              size={size}
              icon={<DesignIcon name="reset" />}
              iconPosition="right"
            >
              Reject
            </TallyButton>
          </Sample>
        ))}
      </StateRow>
      <StateRow label="states">
        <Sample name="TallyButton">
          <TallyButton disabled icon={<DesignIcon name="plus" />}>
            Text
          </TallyButton>
        </Sample>
      </StateRow>
      <StateRow label="compose" className="flex-col items-start gap-3">
        <Sample name="TripFilterButton">
          <TripFilterButton />
        </Sample>
        <Sample name="InviteLinkButton">
          <InviteLinkButton />
        </Sample>
        <Sample name="NudgeButton">
          <NudgeButton />
        </Sample>
        <Sample name="MarkPaidOnBehalfButton">
          <MarkPaidOnBehalfButton />
        </Sample>
        <Sample name="AddFriendsButton">
          <AddFriendsButton />
        </Sample>
        <Sample name="SettleBalanceButton">
          <SettleBalanceButton />
        </Sample>
        <Sample name="ConfirmPaymentButton">
          <ConfirmPaymentButton />
        </Sample>
        <Sample name="AddExpenseButton">
          <AddExpenseButton aria-label="Add expense" />
        </Sample>
      </StateRow>
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <IconButtonClickDemo />
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="icon">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="IconButton">
              <IconButton icon="home" />
            </Sample>
            <Sample name="IconButton">
              <IconButton icon="settings" />
            </Sample>
            <Sample name="IconButton">
              <IconButton icon="home" disabled />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <div className="inline-flex items-center gap-1">
            <Sample name="AmountDisplay">
              <AmountDisplay cents={10_000} />
            </Sample>
            <Sample name="MoreExpenseActionsButton">
              <MoreExpenseActionsButton aria-label="More expense actions" />
            </Sample>
          </div>
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="more expense actions">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="MoreExpenseActionsButton">
            <MoreExpenseActionsButton aria-label="More expense actions" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
