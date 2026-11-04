"use client"

import {
  ArrowLeftRightIcon,
  PlusIcon,
  ReceiptIcon,
  ScrollTextIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { t } from "@/lib/i18n"
import { type Lang, type Tab } from "@/lib/types"

const TABS: {
  id: Tab
  icon: LucideIcon
  key: "gastos" | "hatian" | "activity" | "barkada"
}[] = [
  { id: "gastos", icon: ReceiptIcon, key: "gastos" },
  { id: "hatian", icon: ArrowLeftRightIcon, key: "hatian" },
  { id: "activity", icon: ScrollTextIcon, key: "activity" },
  { id: "barkada", icon: UsersIcon, key: "barkada" },
]

export function BottomNav({
  lang,
  unreadActivity,
  onAdd,
}: {
  lang: Lang
  unreadActivity: number
  onAdd?: () => void
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-center gap-3 bg-surface px-4 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      <TabsList className="h-auto! flex-1 gap-0 rounded-full border-0 bg-card p-1 shadow-sm">
        {TABS.map((item) => {
          const Icon = item.icon
          return (
            <TabsTrigger
              key={item.id}
              value={item.id}
              className="h-14 flex-1 flex-col gap-0.5 rounded-full px-4 py-3 text-2xs font-semibold text-muted-foreground data-active:bg-muted data-active:text-foreground"
            >
              <span className="relative">
                <Icon className="size-4" />
                {item.id === "activity" && unreadActivity > 0 ? (
                  <span className="absolute -top-1.5 -right-3 inline-flex min-h-4 min-w-4 animate-pulse items-center justify-center rounded-full bg-destructive px-1 text-2xs font-bold text-white">
                    {unreadActivity}
                  </span>
                ) : null}
              </span>
              {t(lang, item.key)}
            </TabsTrigger>
          )
        })}
      </TabsList>
      {onAdd ? (
        <Button
          type="button"
          size="icon"
          className="size-16 shrink-0 rounded-full bg-meter-others text-white shadow-md hover:bg-meter-others/90"
          aria-label={t(lang, "add")}
          onClick={onAdd}
        >
          <PlusIcon className="size-6" />
        </Button>
      ) : null}
    </div>
  )
}
