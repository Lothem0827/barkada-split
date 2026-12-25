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
      icon={<DesignIcon name="filter" />}
      className={cn(
        "text-icon-dark-fill hover:text-icon-dark-fill/80",
        className
      )}
      {...props}
    >
      Filter by
    </TallyButton>
  )
}

function InviteLinkButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="secondary"
      size="xxs"
      icon={<DesignIcon name="link" />}
      className={className}
      {...props}
    >
      Invite
    </TallyButton>
  )
}

function NudgeButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="success"
      size="xxs"
      icon={
        <DesignIcon name="nudge" className="[&_path]:stroke-current" />
      }
      className={className}
      {...props}
    >
      Nudge
    </TallyButton>
  )
}

function MarkPaidOnBehalfButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="ghost"
      size="md"
      icon={<DesignIcon name="expenses" />}
      className={className}
      {...props}
    >
      Mark paid on their behalf
    </TallyButton>
  )
}

function AddFriendsButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="ghost"
      size="md"
      icon={<DesignIcon name="plus" />}
      className={className}
      {...props}
    >
      Add friends
    </TallyButton>
  )
}

function SettleBalanceButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="ghost"
      size="md"
      icon={<DesignIcon name="settlement" />}
      className={className}
      {...props}
    >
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
      icon={<DesignIcon name="plus" size="medium" className="size-6" />}
      className={cn("h-16 w-20 px-0", className)}
      {...props}
    />
  )
}

function ConfirmPaymentButton({ className, ...props }: ComposeButtonProps) {
  return (
    <TallyButton
      variant="primary"
      size="md"
      icon={<DesignIcon name="expenses" />}
      className={className}
      {...props}
    >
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
