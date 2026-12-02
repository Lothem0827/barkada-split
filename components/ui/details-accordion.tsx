import type { ComponentProps } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { chevronIconButtonVariants } from "@/components/ui/icon-button"
import { cn } from "cn"

function DetailsAccordion({
  text,
  open = false,
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  text: string
  open?: boolean
}) {
  return (
    <button
      type={type}
      data-slot="details-accordion"
      aria-expanded={open}
      className={cn(
        "inline-flex items-center gap-1.5 font-sans outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    >
      <span className="w-max shrink-0 text-center text-sm leading-5 font-medium text-icon-sub">
        {text}
      </span>
      <span
        className={cn(
          chevronIconButtonVariants({
            wrapper: "circle",
            size: "sm",
            direction: "expand",
          }),
          "inline-flex items-center justify-center transition-transform",
          !open && "-rotate-90"
        )}
        aria-hidden
      >
        <DesignIcon
          name="expandProfileMenu"
          size={10}
          className="size-2.5"
        />
      </span>
    </button>
  )
}

export { DetailsAccordion }
