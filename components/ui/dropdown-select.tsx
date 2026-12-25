import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"

const dropdownSelectVariants = cva(
  "inline-flex shrink-0 items-center outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
  {
    variants: {
      size: {
        lg: "gap-2",
        md: "gap-1",
      },
    },
    defaultVariants: {
      size: "lg",
    },
  }
)

const dropdownSelectLabelVariants = cva(
  "font-sans font-medium whitespace-nowrap text-text-heading",
  {
    variants: {
      size: {
        lg: "text-2xl leading-8",
        md: "text-lg leading-normal",
      },
    },
    defaultVariants: {
      size: "lg",
    },
  }
)

const dropdownSelectIconVariants = cva(
  "inline-flex size-5 shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg_path:not([fill=none])]:fill-current [&_svg_path[stroke]]:stroke-current",
  {
    variants: {
      tone: {
        success: "text-button-primary",
        destructive: "text-destructive-strong",
        neutral: "text-text-heading",
      },
    },
    defaultVariants: {
      tone: "success",
    },
  }
)

function DropdownSelect({
  label = "Siargao Trip",
  size = "lg",
  icon,
  tone = "success",
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> &
  VariantProps<typeof dropdownSelectVariants> & {
    label?: string
    icon?: boolean
    tone?: VariantProps<typeof dropdownSelectIconVariants>["tone"]
  }) {
  return (
    <button
      {...props}
      type={type}
      data-slot="dropdown-select"
      data-size={size}
      data-tone={tone}
      className={cn(dropdownSelectVariants({ size }), className)}
    >
      <span className="inline-flex items-center gap-1">
        {icon ? (
          <span className={dropdownSelectIconVariants({ tone })} aria-hidden>
            <DesignIcon name="expenses" className="size-5" />
          </span>
        ) : null}
        <span
          data-slot="dropdown-select-label"
          className={dropdownSelectLabelVariants({ size })}
        >
          {label}
        </span>
      </span>
      <DesignIcon
        name="expandProfileMenu"
        aria-hidden
        className="size-4 shrink-0 text-icon-sub [&_path]:stroke-current"
      />
    </button>
  )
}

export {
  DropdownSelect,
  dropdownSelectVariants,
  dropdownSelectIconVariants,
}
