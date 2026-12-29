"use client"

import { useMemo, useState, type ComponentType } from "react"
import {
  BanknoteIcon,
  CrownIcon,
  HandIcon,
  HashIcon,
  ReceiptIcon,
  SirenIcon,
  SparklesIcon,
  type LucideProps,
} from "lucide-react"

import { SectionFilterHeader } from "@/components/barkada/section-filter-header"
import {
  DesignIcon,
  type DesignIconName,
} from "@/components/design-system/icons"
import { WrappedCta } from "@/components/barkada/wrapped-cta"
import { ActiveFilterChip, FilteredEmpty } from "@/components/ui/active-filter"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { activityAgo, tripActivityLog } from "@/lib/activity"
import { t } from "@/lib/i18n"
import { type ActivityCategory, type ActivityLogItem, type Lang, type Trip } from "@/lib/types"
import { cn } from "@/lib/utils"

type LucideIcon = ComponentType<LucideProps>

type Glyph =
  | { kind: "lucide"; Icon: LucideIcon }
  | { kind: "design"; name: DesignIconName }

function GlyphIcon({ glyph, className }: { glyph: Glyph; className?: string }) {
  if (glyph.kind === "design") {
    return <DesignIcon name={glyph.name} className={className} aria-hidden />
  }
  const Icon = glyph.Icon
  return <Icon className={className} aria-hidden />
}

type BadgeTone = "unlock" | "lock" | "edit" | "expense" | "member" | "muted"

const ACTIVITY_ICONS: Record<string, Glyph> = {
  "🧾": { kind: "lucide", Icon: BanknoteIcon },
  "✓": { kind: "design", name: "selected" },
  "✅": { kind: "design", name: "selected" },
  "↩️": { kind: "design", name: "reply" },
  "✏️": { kind: "design", name: "editExpense" },
  "🗑️": { kind: "design", name: "delete" },
  "🙋‍♂️": { kind: "lucide", Icon: HandIcon },
  "👀": { kind: "design", name: "view" },
  "➕": { kind: "design", name: "plus" },
  "👋": { kind: "lucide", Icon: HandIcon },
  "🔓": { kind: "design", name: "approvalUnlocked" },
  "🔒": { kind: "design", name: "memberAccessLock" },
  "🔢": { kind: "lucide", Icon: HashIcon },
  "👑": { kind: "lucide", Icon: CrownIcon },
  "🚨": { kind: "lucide", Icon: SirenIcon },
}

const BADGE_TONE_CLASS: Record<BadgeTone, string> = {
  unlock: "bg-activity-unlock text-activity-unlock-foreground",
  lock: "bg-activity-lock text-activity-lock-foreground",
  edit: "bg-activity-edit text-activity-edit-foreground",
  expense: "bg-activity-expense text-activity-expense-foreground",
  member: "bg-activity-member text-activity-member-foreground",
  muted: "bg-muted text-muted-foreground",
}

const FILTERS: {
  id: "all" | ActivityCategory
  label: "activityAll" | "activityGastos" | "activityBayad" | "activityAdmin"
  empty: "activityEmpty" | "activityEmptyGastos" | "activityEmptyBayad" | "activityEmptyAdmin"
  icon: Glyph
}[] = [
  { id: "all", label: "activityAll", empty: "activityEmpty", icon: { kind: "lucide", Icon: SparklesIcon } },
  { id: "gastos", label: "activityGastos", empty: "activityEmptyGastos", icon: { kind: "lucide", Icon: ReceiptIcon } },
  { id: "bayad", label: "activityBayad", empty: "activityEmptyBayad", icon: { kind: "lucide", Icon: BanknoteIcon } },
  { id: "admin", label: "activityAdmin", empty: "activityEmptyAdmin", icon: { kind: "design", name: "friends" } },
]

function badgeToneFor(item: ActivityLogItem): BadgeTone {
  const icon = item.icon.replace(/\uFE0F/g, "")
  if (icon === "🔓") return "unlock"
  if (icon === "🔒") return "lock"
  if (icon === "✏️") return "edit"
  if (icon === "🔢") return "muted"
  if (item.category === "gastos" || item.category === "bayad") return "expense"
  if (item.category === "admin") return "member"
  return "muted"
}

function ActivityIconBadge({ item }: { item: ActivityLogItem }) {
  const glyph = ACTIVITY_ICONS[item.icon] ?? ACTIVITY_ICONS[item.icon.replace(/\uFE0F/g, "")]
  const tone = badgeToneFor(item)
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-header",
        BADGE_TONE_CLASS[tone]
      )}
    >
      {glyph ? <GlyphIcon glyph={glyph} className="size-4" /> : item.icon}
    </span>
  )
}

function ActivityMessage({ item }: { item: ActivityLogItem }) {
  const name = item.actorName
  const index = name ? item.message.indexOf(name) : -1
  if (index < 0) return item.message
  return (
    <>
      {item.message.slice(0, index)}
      <span className="font-semibold text-foreground">{name}</span>
      {item.message.slice(index + name.length)}
    </>
  )
}

export function ActivityLogCard({
  trip,
  now,
  lang,
  onCopy: _onCopy,
  onOpenWrapped,
}: {
  trip: Trip
  now: number
  lang: Lang
  onCopy: (text: string, label: string) => boolean | void | Promise<boolean | void>
  onOpenWrapped: () => void
}) {
  const [filter, setFilter] = useState<"all" | ActivityCategory>("all")
  const [filterOpen, setFilterOpen] = useState(false)
  const items = useMemo(() => tripActivityLog(trip), [trip])
  const active = FILTERS.find((pill) => pill.id === filter) ?? FILTERS[0]
  const filtered = filter === "all" ? items : items.filter((item) => item.category === filter)
  const EmptyGlyph: Glyph =
    active.empty === "activityEmptyBayad"
      ? { kind: "design", name: "view" }
      : active.icon
  const counts = useMemo(
    () =>
      Object.fromEntries(
        FILTERS.map((pill) => [
          pill.id,
          pill.id === "all"
            ? items.length
            : items.filter((item) => item.category === pill.id).length,
        ])
      ) as Record<(typeof FILTERS)[number]["id"], number>,
    [items]
  )

  return (
    <div className="flex flex-col gap-6">
      <SectionFilterHeader
        lang={lang}
        title={t(lang, "activityLog")}
        onFilter={() => setFilterOpen(true)}
      />
      {filter !== "all" ? (
        <div className="flex flex-wrap items-center gap-2 px-2">
          <ActiveFilterChip
            label={t(lang, active.label)}
            clearLabel={t(lang, "filterClear")}
            onClear={() => setFilter("all")}
          />
        </div>
      ) : null}

      <WrappedCta trip={trip} variant="activity" lang={lang} onOpen={onOpenWrapped} />

      {filtered.length ? (
        <ul className="flex w-full flex-col divide-y divide-border px-2">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ActivityIconBadge item={item} />
                <p className="min-w-0 text-sm leading-snug text-muted-foreground">
                  <ActivityMessage item={item} />
                </p>
              </div>
              <time
                className="shrink-0 text-sm text-muted-foreground"
                dateTime={new Date(item.ts).toISOString()}
              >
                {activityAgo(item.ts, now)}
              </time>
            </li>
          ))}
        </ul>
      ) : filter !== "all" && items.length ? (
        <FilteredEmpty
          icon={<GlyphIcon glyph={EmptyGlyph} />}
          message={t(lang, active.empty)}
          showAllLabel={t(lang, "filterShowAll")}
          onShowAll={() => setFilter("all")}
          className="border-0"
        />
      ) : (
        <p className="inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground">
          <GlyphIcon glyph={EmptyGlyph} className="size-3.5 shrink-0" />
          {t(lang, active.empty)}
        </p>
      )}

      <Drawer open={filterOpen} onOpenChange={setFilterOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto h-fit">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "filterBy")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {FILTERS.map((pill) => (
              <Button className="w-full"
                key={pill.id}
                variant={filter === pill.id ? "default" : "outline"}
                size="lg"
                onClick={() => {
                  setFilter(pill.id)
                  setFilterOpen(false)
                }}
              >
                {`${t(lang, pill.label)} (${counts[pill.id]})`}
              </Button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
