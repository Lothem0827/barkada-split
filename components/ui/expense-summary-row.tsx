"use client"

import {
  useEffect,
  useRef,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react"
import { AmountDisplay } from "@/components/barkada/amount-display"
import { DesignIcon } from "@/components/design-system/icons"
import { DeferredImage } from "@/components/ui/deferred-image"
import { DetailsAccordion } from "@/components/ui/details-accordion"
import {
  ItemListCard,
  type ItemListEntry,
} from "@/components/ui/item-list-card"
import { TallyBadge } from "@/components/ui/tally-badge"
import { titleCaseText } from "@/lib/member-names"
import { cn } from "cn"

type ExpenseSummaryChip = {
  id: string
  label: string
  variant?: "success" | "neutral"
}

function ExpenseMark({ src }: { src?: string }) {
  if (src) {
    return (
      <span className="inline-flex size-10 shrink-0 overflow-hidden rounded-xl">
        <DeferredImage src={src} alt="" className="size-full object-cover object-center" />
      </span>
    )
  }

  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-success text-button-primary">
      <DesignIcon name="expenses" size={20} className="size-5" />
    </span>
  )
}

function ExpenseSummaryRow({
  title,
  detail,
  cents,
  src,
  badge,
  open = false,
  items = [],
  chips = [],
  onDetailClick,
  onMore,
  onOpen,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  title: string
  detail: string
  cents: number
  src?: string
  badge?: ReactNode
  open?: boolean
  items?: ItemListEntry[]
  chips?: ExpenseSummaryChip[]
  onDetailClick?: () => void
  onMore?: () => void
  onOpen?: () => void
}) {
  const touchActive = useRef(false)
  const suppressClick = useRef(false)
  const longPressTimer = useRef<number | null>(null)
  const pressStart = useRef<{ x: number; y: number } | null>(null)

  function clearLongPress() {
    if (longPressTimer.current === null) return
    window.clearTimeout(longPressTimer.current)
    longPressTimer.current = null
  }

  useEffect(() => clearLongPress, [])

  function beginPress(clientX: number, clientY: number) {
    clearLongPress()
    pressStart.current = { x: clientX, y: clientY }
    if (!onMore) return
    longPressTimer.current = window.setTimeout(() => {
      longPressTimer.current = null
      pressStart.current = null
      suppressClick.current = true
      onMore()
    }, 500)
  }

  function movePress(clientX: number, clientY: number) {
    const start = pressStart.current
    if (!start) return
    if (Math.abs(clientX - start.x) > 8 || Math.abs(clientY - start.y) > 8) {
      clearLongPress()
    }
  }

  function endPress() {
    clearLongPress()
    pressStart.current = null
    if (suppressClick.current) {
      window.setTimeout(() => {
        suppressClick.current = false
      }, 0)
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    if (event.pointerType === "touch" && touchActive.current) return
    beginPress(event.clientX, event.clientY)
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" && touchActive.current) return
    movePress(event.clientX, event.clientY)
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" && touchActive.current) return
    endPress()
  }

  function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch" && touchActive.current) return
    endPress()
  }

  function handleTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    touchActive.current = true
    const touch = event.touches[0]
    if (event.touches.length !== 1 || !touch) {
      endPress()
      return
    }
    beginPress(touch.clientX, touch.clientY)
  }

  function handleTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const touch = event.touches[0]
    if (!touch) return
    movePress(touch.clientX, touch.clientY)
  }

  function handleTouchEnd() {
    touchActive.current = false
    endPress()
  }

  return (
    <div
      data-slot="expense-summary-row"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onClickCapture={(event) => {
        if (!suppressClick.current) return
        event.preventDefault()
        event.stopPropagation()
        suppressClick.current = false
      }}
      className={cn(
        "flex w-full flex-col items-start gap-3 rounded-[28px] bg-background p-4 select-none [-webkit-touch-callout:none]",
        onOpen && "cursor-pointer",
        className
      )}
      {...props}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen}
      onKeyDown={
        onOpen
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onOpen()
              }
            }
          : undefined
      }
    >
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-3">
          <ExpenseMark src={src} />
          <div className="flex flex-col items-start justify-center gap-1">
            <p className="text-sm leading-5 font-semibold text-text-heading">
              {titleCaseText(title)}
            </p>
            {badge}
            {onOpen ? (
              <p className="w-max shrink-0 text-center text-xs leading-5 font-medium text-icon-sub">
                {detail}
              </p>
            ) : (
              <DetailsAccordion
                text={detail}
                open={open}
                onClick={onDetailClick}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 pr-2">
          <AmountDisplay cents={cents} size="sm" />
          {/* <MoreExpenseActionsButton aria-label="More expense actions" onClick={onMore} /> */}
        </div>
      </div>
      {open && items.length ? (
        <ItemListCard items={items} totalCents={cents} chips={chips} />
      ) : open && chips.length ? (
        <div className="flex w-full flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <TallyBadge key={chip.id} variant={chip.variant ?? "neutral"}>
              {chip.label}
            </TallyBadge>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export { ExpenseSummaryRow }
export type { ExpenseSummaryChip }
