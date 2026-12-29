"use client"

import { DesignIcon } from "@/components/design-system/icons"

import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { cn } from "cn"

function ActiveFilterChip({
  label,
  clearLabel,
  onClear,
  className,
}: {
  label: string
  clearLabel: string
  onClear: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      data-slot="active-filter-chip"
      aria-label={`${clearLabel}: ${label}`}
      onClick={onClear}
      className={cn(
        "inline-flex min-h-8 max-w-full shrink-0 items-center gap-1.5 rounded-full bg-icon-dark-fill py-1 pr-2.5 pl-3 font-sans text-sm leading-5 font-semibold text-icon-light-fill transition-[opacity,transform] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
    >
      <span className="truncate">{label}</span>
      <DesignIcon name="close" aria-hidden className="size-3.5" />
    </button>
  )
}

function FilteredEmpty({
  icon,
  message,
  showAllLabel,
  onShowAll,
  className,
}: {
  icon?: ReactNode
  message: string
  showAllLabel: string
  onShowAll: () => void
  className?: string
}) {
  return (
    <Empty className={cn("border", className)}>
      <EmptyHeader>
        {icon ? <EmptyMedia variant="icon">{icon}</EmptyMedia> : null}
        <EmptyTitle>{message}</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onClick={onShowAll}>
          {showAllLabel}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

export { ActiveFilterChip, FilteredEmpty }
