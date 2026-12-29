import { DesignIcon } from "@/components/design-system/icons"

import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

export function SectionFilterHeader({
  lang,
  title,
  onFilter,
}: {
  lang: Lang
  title: string
  onFilter: () => void
}) {
  return (
    <div className="flex w-full items-center justify-between gap-2 px-2">
      <h2 className="min-w-0 flex-1 font-heading text-lg font-bold text-foreground">{title}</h2>
      <button
        type="button"
        className="inline-flex shrink-0 items-center gap-1.5 text-base font-semibold text-brand-muted"
        onClick={onFilter}
      >
        <DesignIcon name="filter" className="size-4" />
        {t(lang, "filterBy")}
      </button>
    </div>
  )
}
