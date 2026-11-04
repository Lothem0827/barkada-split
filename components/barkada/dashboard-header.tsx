"use client"

import {
  appHeaderClassName,
  appHeaderContentMinClassName,
} from "@/components/barkada/app-header"
import { ProfilePill } from "@/components/barkada/profile-sheet"
import { cn } from "cn"

export function DashboardHeader({
  title,
  onProfile,
  className,
}: {
  title: string
  onProfile: () => void
  className?: string
}) {
  return (
    <header className={cn(appHeaderClassName, "bg-transparent", className)}>
      <h1
        className={cn(
          appHeaderContentMinClassName,
          "flex min-w-0 flex-1 items-center font-heading text-3xl font-bold text-foreground wrap-break-word"
        )}
      >
        {title}
      </h1>
      <ProfilePill onClick={onProfile} />
    </header>
  )
}
