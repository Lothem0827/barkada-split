import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import {
  DesignIcon,
  type DesignIconName,
} from "@/components/design-system/icons"
import { TallyButton } from "@/components/ui/tally-button"
import { cn } from "cn"

function IconButton({
  icon,
  className,
  "aria-label": ariaLabel,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "children" | "variant" | "size" | "icon"
> & {
  icon: DesignIconName
  "aria-label": string
}) {
  return (
    <TallyButton
      variant="neutral"
      size="md"
      aria-label={ariaLabel}
      icon={<DesignIcon name={icon} />}
      className={cn(
        "size-10 rounded-xl bg-background px-0 text-icon-dark-fill hover:bg-background/80",
        className
      )}
      {...props}
    />
  )
}

const chevronIconButtonVariants = cva(
  "px-0 text-icon-sub [&_svg]:fill-none [&_svg]:transition-transform [&_svg_path]:fill-none [&_svg_path]:stroke-current",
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

function ChevronIconButton({
  wrapper = "circle",
  size = "sm",
  direction = "expand",
  className,
  "aria-label": ariaLabel,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "children" | "variant" | "size" | "icon"
> &
  VariantProps<typeof chevronIconButtonVariants> & {
    "aria-label": string
  }) {
  return (
    <TallyButton
      variant="ghost"
      size="sm"
      aria-label={ariaLabel}
      aria-expanded={direction === "collapse"}
      icon={
        <DesignIcon
          name="expandProfileMenu"
          className={size === "lg" ? "size-4" : "size-2.5"}
        />
      }
      className={cn(
        chevronIconButtonVariants({ wrapper, size, direction }),
        className
      )}
      {...props}
    />
  )
}

function MoreExpenseActionsButton({
  className,
  "aria-label": ariaLabel,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "children" | "variant" | "size" | "icon"
> & {
  "aria-label": string
}) {
  return (
    <TallyButton
      variant="ghost"
      size="sm"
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
  ChevronIconButton,
  IconButton,
  MoreExpenseActionsButton,
  chevronIconButtonVariants,
}
