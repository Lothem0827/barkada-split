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
import { Button } from "@/components/ui/button"
import {
  ChevronIconButton,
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
  "ghost",
  "link",
  "error",
] as const

const TALLY_BUTTON_SIZES = ["sm", "md", "lg"] as const

const BUTTON_VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
  "brand",
  "inverse",
  "brandLink",
] as const

const BUTTON_SIZES = [
  "default",
  "xs",
  "sm",
  "lg",
  "touch",
  "cta",
  "dock",
  "icon",
  "icon-xs",
  "icon-sm",
  "icon-lg",
] as const

function ChevronIconDemo() {
  const [open, setOpen] = useState(false)
  const direction = open ? "collapse" : "expand"

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Sample name="ChevronIconButton">
        <ChevronIconButton
          wrapper="circle"
          size="sm"
          direction={direction}
          aria-label={open ? "Collapse" : "Expand"}
          onClick={() => setOpen((v) => !v)}
        />
      </Sample>
      <Sample name="ChevronIconButton">
        <ChevronIconButton
          wrapper="circle"
          size="lg"
          direction={direction}
          aria-label={open ? "Collapse" : "Expand"}
          onClick={() => setOpen((v) => !v)}
        />
      </Sample>
      <Sample name="ChevronIconButton">
        <ChevronIconButton
          wrapper="none"
          size="sm"
          direction={direction}
          aria-label={open ? "Collapse" : "Expand"}
          onClick={() => setOpen((v) => !v)}
        />
      </Sample>
      <Sample name="ChevronIconButton">
        <ChevronIconButton
          wrapper="none"
          size="lg"
          direction={direction}
          aria-label={open ? "Collapse" : "Expand"}
          onClick={() => setOpen((v) => !v)}
        />
      </Sample>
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
      {TALLY_BUTTON_VARIANTS.map((variant) => (
        <StateRow key={variant} label={variant}>
          {TALLY_BUTTON_SIZES.map((size) => (
            <Sample key={size} name="TallyButton">
              <TallyButton variant={variant} size={size}>
                <DesignIcon name="plus" data-icon="inline-start" />
                Text
              </TallyButton>
            </Sample>
          ))}
        </StateRow>
      ))}
      <StateRow label="states">
        <Sample name="TallyButton">
          <TallyButton disabled>
            <DesignIcon name="plus" data-icon="inline-start" />
            Text
          </TallyButton>
        </Sample>
      </StateRow>
      {BUTTON_VARIANTS.map((variant) => (
        <StateRow key={variant} label={`button · ${variant}`}>
          <Sample name="Button">
            <Button variant={variant}>
              <DesignIcon name="plus" data-icon="inline-start" />
              Text
            </Button>
          </Sample>
        </StateRow>
      ))}
      <StateRow label="button · sizes">
        {BUTTON_SIZES.map((size) =>
          size.startsWith("icon") ? (
            <Sample key={size} name="Button">
              <Button size={size} aria-label={`${size} button`}>
                <DesignIcon name="plus" />
              </Button>
            </Sample>
          ) : (
            <Sample key={size} name="Button">
              <Button size={size}>
                <DesignIcon name="plus" data-icon="inline-start" />
                Text
              </Button>
            </Sample>
          )
        )}
      </StateRow>
      <StateRow label="button · disabled">
        <Sample name="Button">
          <Button disabled>
            <DesignIcon name="plus" data-icon="inline-start" />
            Text
          </Button>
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
      <StateRow label="icon">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="IconButton">
              <IconButton icon="home" aria-label="Home" />
            </Sample>
            <Sample name="IconButton">
              <IconButton icon="settings" aria-label="Settings" />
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
      <InteractiveRow>
        <PreviewFrame className="border-0 bg-surface">
          <ChevronIconDemo />
        </PreviewFrame>
      </InteractiveRow>
      <StateRow label="chevron · circle · sm">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="circle"
                size="sm"
                direction="expand"
                aria-label="Expand"
              />
            </Sample>
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="circle"
                size="sm"
                direction="collapse"
                aria-label="Collapse"
              />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="chevron · circle · lg">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="circle"
                size="lg"
                direction="expand"
                aria-label="Expand"
              />
            </Sample>
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="circle"
                size="lg"
                direction="collapse"
                aria-label="Collapse"
              />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="chevron · none · sm">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="none"
                size="sm"
                direction="expand"
                aria-label="Expand"
              />
            </Sample>
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="none"
                size="sm"
                direction="collapse"
                aria-label="Collapse"
              />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
      <StateRow label="chevron · none · lg">
        <PreviewFrame className="border-0 bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="none"
                size="lg"
                direction="expand"
                aria-label="Expand"
              />
            </Sample>
            <Sample name="ChevronIconButton">
              <ChevronIconButton
                wrapper="none"
                size="lg"
                direction="collapse"
                aria-label="Collapse"
              />
            </Sample>
          </div>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
