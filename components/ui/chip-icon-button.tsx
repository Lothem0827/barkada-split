import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import {
  DesignIcon,
  designIconAriaLabel,
  type DesignIconName,
} from "@/components/design-system/icons"
import { cn } from "cn"

const chipIconButtonVariants = cva(
  "inline-flex size-6 shrink-0 items-center justify-center overflow-clip rounded-full transition-[color,background-color,opacity] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg_path:not([fill=none])]:fill-current [&_svg_path[stroke]]:stroke-current",
  {
    variants: {
      variant: {
        neutral: "bg-surface-neutral text-icon-sub hover:bg-surface-neutral/80",
        ghost: "bg-transparent text-icon-sub hover:opacity-80",
        success: "bg-alert-success text-brand-strong hover:bg-alert-success/80",
        destructive:
          "bg-alert-error text-destructive-strong hover:bg-alert-error/80",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
)

function ChipIconButton({
  icon,
  variant = "neutral",
  className,
  type = "button",
  "aria-label": ariaLabel,
  "aria-hidden": ariaHidden,
  ...props
}: Omit<ComponentProps<"button">, "children"> &
  VariantProps<typeof chipIconButtonVariants> & {
    icon: DesignIconName
  }) {
  return (
    <button
      type={type}
      data-slot="chip-icon-button"
      data-variant={variant}
      aria-label={designIconAriaLabel(icon, ariaLabel, ariaHidden)}
      aria-hidden={ariaHidden}
      className={cn(chipIconButtonVariants({ variant }), className)}
      {...props}
    >
      <DesignIcon name={icon} aria-hidden className="size-4" />
    </button>
  )
}

export { ChipIconButton, chipIconButtonVariants }
