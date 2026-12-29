import { cn } from "@/lib/utils"
import { dayStr } from "@/lib/calc"
import { sulkMeta, t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

const FILL = ["bg-l0", "bg-l1", "bg-l2", "bg-l3", "bg-l4"] as const

export function SulkMeter({
  days,
  lang,
  variant = "compact",
  name,
  startDays,
}: {
  days: number
  lang: Lang
  variant?: "compact" | "bar"
  name?: string
  startDays?: number
}) {
  const meta = sulkMeta(lang, days, startDays)

  if (variant === "bar") {
    return (
      <div className="flex w-full flex-col items-start gap-3" role="img" aria-label={`${meta.name}, ${dayStr(days, lang)}`}>
        <div className="flex w-full items-start gap-1">
          {FILL.map((fill) => (
            <span key={fill} className={cn("h-4 min-w-0 flex-1 rounded-md", fill)} />
          ))}
        </div>
        <div className="flex w-full items-center justify-between gap-2 text-sm font-semibold whitespace-nowrap">
          <p className="text-muted-foreground">
            {t(lang, "isSulking").replace("{name}", name ?? meta.name)}
          </p>
          <p className="text-muted-foreground/60">
            {t(lang, "daysNoPayment").replace("{n}", String(days))}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="img"
      aria-label={`${meta.name}, ${dayStr(days, lang)}`}
    >
      <span className="flex gap-0.5">
        {FILL.map((fill, index) => (
          <span
            key={fill}
            className={cn(
              "h-2 w-4 rounded-sm border",
              index <= meta.level ? fill : "bg-muted"
            )}
          />
        ))}
      </span>
      <span className="text-xs font-medium">
        {meta.emoji} {meta.name} · {dayStr(days, lang)}
      </span>
    </div>
  )
}
