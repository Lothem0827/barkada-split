import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { TallyButton } from "@/components/ui/tally-button"
import { cn } from "cn"

type ComposeButtonProps = Omit<
  ComponentProps<typeof TallyButton>,
  "variant" | "size" | "children"
>

function TripFilterButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="ghost"
      size="md"
      className={cn(
        "text-icon-dark-fill hover:text-icon-dark-fill/80",
        className
      )}
      {...props}
    >
      <DesignIcon name="filter" data-icon="inline-start" />
      Filter by
    </TallyButton>
  )
}

function InviteLinkButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="secondary" size="sm" className={className} {...props}>
      <DesignIcon name="link" data-icon="inline-start" />
      Invite
    </TallyButton>
  )
}

function NudgeButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="secondary" size="sm" className={className} {...props}>
      <DesignIcon
        name="nudge"
        data-icon="inline-start"
        className="[&_path]:stroke-current"
      />
      Nudge
    </TallyButton>
  )
}

function MarkPaidOnBehalfButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="link" size="md" className={className} {...props}>
      <DesignIcon name="expenses" data-icon="inline-start" />
      Mark paid on their behalf
    </TallyButton>
  )
}

function AddFriendsButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="link" size="md" className={className} {...props}>
      <DesignIcon name="plus" data-icon="inline-start" />
      Add friends
    </TallyButton>
  )
}

function SettleBalanceButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="link" size="md" className={className} {...props}>
      <DesignIcon name="settlement" data-icon="inline-start" />
      Settle balance now
    </TallyButton>
  )
}

function AddExpenseButton({
  className,
  "aria-label": ariaLabel,
  ...props
}: ComposeButtonProps & { "aria-label": string }) {
  return (
    <TallyButton
      variant="primary"
      size="md"
      aria-label={ariaLabel}
      className={cn("h-16 w-20 px-0", className)}
      {...props}
    >
      <DesignIcon name="plus" data-icon="inline-start" />
    </TallyButton>
  )
}

function ConfirmPaymentButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton variant="primary" size="md" className={className} {...props}>
      <DesignIcon name="expenses" data-icon="inline-start" />
      Click to confirm payment
    </TallyButton>
  )
}

export {
  AddExpenseButton,
  AddFriendsButton,
  ConfirmPaymentButton,
  InviteLinkButton,
  MarkPaidOnBehalfButton,
  NudgeButton,
  SettleBalanceButton,
  TripFilterButton,
}
