import type { ReactNode } from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { DesignIcon } from "@/components/design-system/icons"

const tallyButtonVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-full font-sans font-semibold whitespace-nowrap transition-[color,background-color,border-color,opacity] duration-75 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:fill-current [&_svg_path:not([fill=none])]:fill-current [&_svg_path[stroke]]:stroke-current",
  {
    variants: {
      variant: {
        primary:
          "bg-button-primary text-icon-light-fill hover:bg-button-primary/90",
        secondary:
          "bg-icon-dark-fill text-icon-light-fill hover:bg-icon-dark-fill/90",
        neutral:
          "bg-surface-neutral text-text-heading hover:bg-surface-neutral/80",
        success: "bg-alert-success text-brand-strong hover:bg-alert-success/80",
        ghost: "bg-transparent text-brand-strong hover:text-brand-strong/80",
        outline:
          "border border-surface-neutral bg-transparent text-text-heading hover:bg-surface-neutral",
        destructive:
          "bg-destructive-strong text-icon-light-fill hover:bg-destructive-strong/90",
      },
      size: {
        lg: "gap-2 px-6 py-4 text-base leading-normal [&_svg:not([class*='size-'])]:size-4",
        md: "gap-1.5 px-4 py-2.5 text-base leading-normal [&_svg:not([class*='size-'])]:size-3.5",
        sm: "gap-1.5 border px-4 py-2 text-sm leading-normal [&_svg:not([class*='size-'])]:size-3.5",
        xxs: "gap-1.5 px-4 py-1.5 text-sm leading-normal [&_svg:not([class*='size-'])]:size-3",
      },
    },
    compoundVariants: [
      {
        size: "sm",
        variant: [
          "primary",
          "secondary",
          "neutral",
          "success",
          "ghost",
          "destructive",
        ],
        class: "border-transparent",
      },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function TallyButton({
  className,
  variant = "primary",
  size = "md",
  icon = <DesignIcon name="plus" />,
  iconPosition = "left",
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof tallyButtonVariants> & {
    icon?: ReactNode
    iconPosition?: "left" | "right"
  }) {
  return (
    <ButtonPrimitive
      data-slot="tally-button"
      className={cn(
        tallyButtonVariants({ variant, size }),
        icon && iconPosition === "right" && "flex-row-reverse",
        className
      )}
      {...props}
    >
      {icon ? (
        <span
          data-icon={iconPosition === "right" ? "inline-end" : "inline-start"}
          className="inline-flex"
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      {children}
    </ButtonPrimitive>
  )
}

export { TallyButton, tallyButtonVariants }
