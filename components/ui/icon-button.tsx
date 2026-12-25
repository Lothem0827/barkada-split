import type { ComponentProps } from "react"
import { cva } from "class-variance-authority"

import {
  DesignIcon,
  designIconAriaLabel,
  type DesignIconName,
} from "@/components/design-system/icons"
import { TallyButton } from "@/components/ui/tally-button"
import { cn } from "cn"

function IconButton({
  icon,
  className,
  "aria-label": ariaLabel,
  "aria-hidden": ariaHidden,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "children" | "variant" | "size" | "icon" | "iconPosition"
> & {
  icon: DesignIconName
}) {
  return (
    <TallyButton
      variant="neutral"
      size="md"
      aria-label={designIconAriaLabel(icon, ariaLabel, ariaHidden)}
      aria-hidden={ariaHidden}
      icon={<DesignIcon name={icon} aria-hidden className="size-5" />}
      className={cn(
        "size-10 rounded-icon-button bg-card px-0 text-icon-dark-fill hover:bg-card/80",
        className
      )}
      {...props}
    />
  )
}

const chevronIconButtonVariants = cva(
  "px-0 text-icon-sub hover:text-icon-sub [&_svg]:fill-none [&_svg]:transition-transform [&_svg_path]:fill-none [&_svg_path]:stroke-current",
  {
    variants: {
      wrapper: {
        circle: "rounded-full bg-surface-neutral hover:bg-surface-neutral/80",
        none: "bg-transparent hover:bg-transparent hover:opacity-80",
      },
      size: {
        sm: "size-4",
        lg: "size-6",
      },
      direction: {
        expand: "",
        collapse: "[&_svg]:rotate-180",
      },
    },
    defaultVariants: {
      wrapper: "circle",
      size: "sm",
      direction: "expand",
    },
  }
)

function MoreExpenseActionsButton({
  className,
  "aria-label": ariaLabel,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "children" | "variant" | "size" | "icon" | "iconPosition"
> & {
  "aria-label": string
}) {
  return (
    <TallyButton
      variant="ghost"
      size="xxs"
      aria-label={ariaLabel}
      icon={
        <DesignIcon name="moreExpenseActions" size="medium" className="size-6" />
      }
      className={cn("size-6 px-0", className)}
      {...props}
    />
  )
}

export {
  IconButton,
  MoreExpenseActionsButton,
  chevronIconButtonVariants,
}
