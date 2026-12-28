import { CloudOffIcon } from "lucide-react"

import { TallyBadge } from "@/components/ui/tally-badge"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"
import { cn } from "cn"

export function ExpenseSyncBadge({ lang, className }: { lang: Lang; className?: string }) {
  return (
    <TallyBadge
      variant="warning"
      className={cn("max-w-full items-start gap-1 text-left whitespace-normal leading-tight", className)}
    >
      <CloudOffIcon className="mt-0.5 size-3 shrink-0" aria-hidden />
      <span>{t(lang, "notSyncedLocal")}</span>
    </TallyBadge>
  )
}
