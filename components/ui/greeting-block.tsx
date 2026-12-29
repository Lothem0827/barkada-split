import type { ComponentProps } from "react"

import { TallyAvatar } from "@/components/ui/tally-avatar"
import { cn } from "cn"

function GreetingBlock({
  greeting = "Good morning,",
  name,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  greeting?: string
  name: string
}) {
  return (
    <div
      data-slot="greeting-block"
      className={cn("flex items-center gap-2.5", className)}
      {...props}
    >
      <div className="flex items-center justify-end rounded-xl bg-background p-1">
        <TallyAvatar
          name={name}
          size="default"
          className="bg-brand text-brand-foreground"
        />
      </div>
      <div className="flex flex-col items-start">
        <p className="font-sans text-sm leading-normal font-medium text-text-subtitle">
          {greeting}
        </p>
        <p className="font-sans text-lg leading-normal font-medium text-text-heading">
          {name}
        </p>
      </div>
    </div>
  )
}

export { GreetingBlock }
