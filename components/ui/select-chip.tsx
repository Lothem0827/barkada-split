"use client"

import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps, ReactNode } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { cn } from "cn"

const selectChipVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border font-sans font-semibold whitespace-nowrap transition-[color,background-color,border-color] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:fill-current [&_svg_path]:fill-current",
  {
    variants: {
      variant: {
        default: "",
        name: "py-1 pr-3 pl-1.5 text-sm leading-5",
      },
      size: {
        lg: "",
        md: "",
      },
      selected: {
        true: "border-alert-success-border bg-alert-success text-alert-success-foreground",
        false: "border-transparent bg-surface-neutral text-text-heading",
      },
    },
    compoundVariants: [
      { variant: "default", size: "lg", class: "px-5 py-2.5 text-sm leading-5" },
      { variant: "default", size: "md", class: "px-4.5 py-2 text-xs leading-4" },
    ],
    defaultVariants: {
      variant: "default",
      size: "lg",
      selected: false,
    },
  }
)

function SelectChip({
  text,
  variant = "default",
  size = "lg",
  selected = false,
  avatar,
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> &
  VariantProps<typeof selectChipVariants> & {
    text: string
    avatar?: ReactNode
  }) {
  const showAvatar = variant === "name"

  return (
    <button
      type={type}
      data-slot="select-chip"
      data-variant={variant}
      aria-pressed={selected === true}
      className={cn(selectChipVariants({ variant, size, selected, className }))}
      {...props}
    >
      {showAvatar
        ? (avatar ?? <TallyAvatar name={text} size="sm" stroke />)
        : null}
      <span className="shrink-0 text-center">{text}</span>
      {selected ? (
        <DesignIcon name="selected" size={12} aria-hidden className="size-3" />
      ) : null}
    </button>
  )
}

export { SelectChip, selectChipVariants }
