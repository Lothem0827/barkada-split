"use client"

import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps, ReactNode } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { cn } from "cn"

const selectChipVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border font-sans text-sm leading-normal font-medium whitespace-nowrap transition-[color,background-color,border-color] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:fill-current [&_svg_path]:fill-current",
  {
    variants: {
      variant: {
        default: "",
        name: "py-1 pr-3 pl-1.5",
      },
      size: {
        lg: "",
        md: "",
      },
      selected: {
        true: "border-alert-success-border bg-alert-success text-alert-success-foreground",
        false: "border-transparent bg-surface-neutral text-text-heading",
      },
      tone: {
        brand: "",
        neutral: "",
      },
    },
    compoundVariants: [
      { variant: "default", size: "lg", class: "px-6 py-3" },
      { variant: "default", size: "md", class: "px-6 py-2" },
      {
        tone: "neutral",
        selected: true,
        class: "border-surface-neutral bg-surface-neutral text-text-heading",
      },
      {
        tone: "neutral",
        selected: false,
        class: "border-surface-neutral bg-background text-text-heading",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "lg",
      selected: false,
      tone: "brand",
    },
  }
)

function SelectChip({
  text,
  variant = "default",
  size = "lg",
  selected = false,
  tone = "brand",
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
      data-tone={tone}
      aria-pressed={selected ? true : false}
      className={cn(
        selectChipVariants({ variant, size, selected, tone, className })
      )}
      {...props}
    >
      {showAvatar
        ? (avatar ?? <TallyAvatar name={text} size="sm" stroke />)
        : null}
      <span className="shrink-0 text-center">{text}</span>
      {selected && tone === "brand" ? (
        <DesignIcon name="selected" aria-hidden className="size-3" />
      ) : null}
    </button>
  )
}

export { SelectChip, selectChipVariants }
