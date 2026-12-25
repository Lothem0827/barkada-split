import type { ComponentProps } from "react"
import { cn } from "cn"

import { TallyButton } from "@/components/ui/tally-button"

function SeeAllButton({
  label = "See all",
  className,
  ...props
}: Omit<
  ComponentProps<typeof TallyButton>,
  "variant" | "size" | "icon" | "children"
> & {
  label?: string
}) {
  return (
    <TallyButton
      variant="ghost"
      size="sm"
      icon={null}
      data-slot="see-all-button"
      className={cn(
        "font-medium text-text-subtitle hover:text-text-subtitle/80",
        className
      )}
      {...props}
    >
      {label}
    </TallyButton>
  )
}

export { SeeAllButton }
