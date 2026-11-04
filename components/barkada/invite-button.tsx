"use client"

import type { ComponentProps } from "react"
import { Link2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "cn"

export function InviteButton({
  children,
  className,
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      size="sm"
      variant="inverse"
      className={cn(
        "h-auto w-fit shrink-0 gap-1.5 rounded-full px-4 py-2 text-sm font-semibold has-data-[icon=inline-start]:pl-4",
        className
      )}
      {...props}
    >
      <Link2Icon className="size-4" data-icon="inline-start" />
      {children}
    </Button>
  )
}
