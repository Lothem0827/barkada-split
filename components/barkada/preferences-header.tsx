"use client"

import { DesignIcon } from "@/components/design-system/icons"

import {
  appHeaderClassName,
  appHeaderContentMinClassName,
  appHeaderIconButtonClassName,
} from "@/components/barkada/app-header"
import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"
import { cn } from "cn"

export function PreferencesHeader({
  lang,
  title,
  onClose,
  className,
}: {
  lang: Lang
  title: string
  onClose: () => void
  className?: string
}) {
  return (
    <header className={cn(appHeaderClassName, "bg-muted", className)}>
      <h1
        className={cn(
          appHeaderContentMinClassName,
          "flex min-w-0 flex-1 items-center font-heading text-2xl font-bold text-foreground wrap-break-word"
        )}
      >
        {title}
      </h1>
      <Button
        type="button"
        variant="ghost"
        size="md"
        className={cn(appHeaderIconButtonClassName, "px-0")}
        aria-label={t(lang, "done")}
        onClick={onClose}
      >
        <DesignIcon name="close" className="size-5" />
      </Button>
    </header>
  )
}
