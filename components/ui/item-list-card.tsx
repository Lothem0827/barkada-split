import type { ComponentProps } from "react"

import { Separator } from "@/components/ui/separator"
import { TallyBadge } from "@/components/ui/tally-badge"
import { peso } from "@/lib/calc"
import { cn } from "cn"

type ItemListEntry = {
  id: string
  name: string
  cents: number
}

type ItemListChip = {
  id: string
  label: string
  variant?: "success" | "neutral"
}

const BOTTOM_NOTCHES = 14

function ItemListCard({
  title = "Item List",
  items,
  totalCents,
  chips = [],
  className,
  ...props
}: Omit<ComponentProps<"section">, "children" | "title"> & {
  title?: string
  items: ItemListEntry[]
  totalCents?: number
  chips?: ItemListChip[]
}) {
  const total = totalCents ?? items.reduce((sum, item) => sum + item.cents, 0)

  return (
    <section
      data-slot="item-list-card"
      className={cn(
        "relative flex w-full flex-col gap-4 bg-gray-50 px-5 pt-4 pb-7 text-foreground",
        className
      )}
      {...props}
    >
      <h3 className="text-center font-mono text-base leading-6 font-semibold">
        {title}
      </h3>

      <Separator className="bg-divider-light" />

      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-start justify-between gap-3 font-mono text-sm leading-5"
          >
            <span className="min-w-0 wrap-break-word">{item.name}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {peso(item.cents)}
            </span>
          </li>
        ))}
      </ul>

      <Separator className="bg-divider-light" />

      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 font-mono text-sm leading-5 font-semibold">
          <span>Total Expense</span>
          <span className="shrink-0 tabular-nums">{peso(total)}</span>
        </div>
        {chips.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <TallyBadge key={chip.id} variant={chip.variant ?? "neutral"}>
                {chip.label}
              </TallyBadge>
            ))}
          </div>
        ) : null}
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-2 -bottom-2.5 flex h-5 items-center justify-between"
      >
        {Array.from({ length: BOTTOM_NOTCHES }, (_, index) => (
          <span
            key={index}
            className={cn(
              "shrink-0 rounded-full bg-background",
              index === 0 || index === BOTTOM_NOTCHES - 1
                ? "size-5"
                : "size-3.5"
            )}
          />
        ))}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-2 top-14 flex h-5 -translate-y-1/2 items-center justify-between"
      >
        <span className="size-5 rounded-full bg-background" />
        <span className="size-5 rounded-full bg-background" />
      </div>
    </section>
  )
}

export { ItemListCard }
export type { ItemListChip, ItemListEntry }
