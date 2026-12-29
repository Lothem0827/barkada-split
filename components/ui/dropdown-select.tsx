import { DesignIcon, type DesignIconName } from "@/components/design-system/icons"

import type { ComponentProps } from "react"

import { cn } from "cn"

const SIZES = {
  default: {
    root: "gap-1",
    label: "text-lg leading-normal font-medium",
    icon: "size-4",
  },
  large: {
    root: "gap-2",
    label: "text-2xl leading-8 font-medium!",
    icon: "size-5",
  },
} as const

function DropdownSelect({
  label = "Across all trips",
  size = "default",
  icon,
  iconPosition = "left",
  iconClassName,
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label?: string
  size?: keyof typeof SIZES
  icon?: DesignIconName
  iconPosition?: "left" | "right"
  iconClassName?: string
}) {
  const styles = SIZES[size]
  const iconElement = icon ? (
    <DesignIcon
      name={icon}
      className={cn(styles.icon, "shrink-0 text-button-primary", iconClassName)}
    />
  ) : null

  return (
    <button
      type={type}
      data-slot="dropdown-select"
      className={cn(
        "inline-flex shrink-0 items-center font-sans text-text-heading outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:shrink-0",
        styles.root,
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-1">
        {iconPosition === "left" ? iconElement : null}
        <span className={styles.label}>{label}</span>
        {iconPosition === "right" ? iconElement : null}
      </span>
      <DesignIcon name="expandProfileMenu" className="size-4 text-icon-sub" />
    </button>
  )
}

export { DropdownSelect }
