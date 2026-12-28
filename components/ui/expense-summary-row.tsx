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

const SEAL_PATH =
  "M0.023 8.437C0.068 8.608 0.180 8.754 0.333 8.842C0.333 8.842 1.606 9.578 1.606 9.578C1.606 9.578 1.606 11.044 1.606 11.044C1.606 11.221 1.676 11.391 1.801 11.516C1.926 11.641 2.096 11.711 2.273 11.711C2.273 11.711 3.739 11.711 3.739 11.711C3.739 11.711 4.475 12.984 4.475 12.984C4.534 13.085 4.618 13.169 4.719 13.227C4.821 13.286 4.935 13.317 5.052 13.317C5.168 13.317 5.284 13.287 5.386 13.227C5.386 13.227 6.658 12.492 6.658 12.492C6.658 12.492 7.932 13.228 7.932 13.228C8.085 13.317 8.266 13.341 8.437 13.295C8.608 13.249 8.754 13.138 8.842 12.985C8.842 12.985 9.578 11.711 9.578 11.711C9.578 11.711 11.044 11.711 11.044 11.711C11.220 11.711 11.390 11.641 11.515 11.516C11.640 11.391 11.710 11.222 11.710 11.045C11.710 11.045 11.710 9.579 11.710 9.579C11.710 9.579 12.984 8.843 12.984 8.843C13.059 8.799 13.126 8.741 13.179 8.671C13.232 8.602 13.271 8.522 13.294 8.438C13.317 8.353 13.322 8.265 13.311 8.178C13.299 8.091 13.271 8.007 13.227 7.931C13.227 7.931 12.492 6.659 12.492 6.659C12.492 6.659 13.228 5.387 13.228 5.387C13.316 5.234 13.340 5.052 13.294 4.881C13.249 4.710 13.137 4.565 12.984 4.476C12.984 4.476 11.711 3.740 11.711 3.740C11.711 3.740 11.711 2.273 11.711 2.273C11.711 2.097 11.641 1.927 11.516 1.802C11.391 1.677 11.221 1.607 11.044 1.607C11.044 1.607 9.578 1.607 9.578 1.607C9.578 1.607 8.843 0.334 8.843 0.334C8.754 0.181 8.609 0.069 8.438 0.023C8.354 0.001 8.265 -0.005 8.179 0.006C8.092 0.018 8.008 0.046 7.932 0.090C7.932 0.090 6.658 0.825 6.658 0.825C6.658 0.825 5.386 0.089 5.386 0.089C5.232 0.001 5.051 -0.023 4.880 0.023C4.709 0.068 4.563 0.180 4.475 0.333C4.475 0.333 3.739 1.606 3.739 1.606C3.739 1.606 2.273 1.606 2.273 1.606C2.096 1.606 1.926 1.676 1.801 1.801C1.676 1.926 1.606 2.096 1.606 2.273C1.606 2.273 1.606 3.739 1.606 3.739C1.606 3.739 0.333 4.475 0.333 4.475C0.180 4.564 0.068 4.710 0.023 4.881C-0.023 5.051 0.001 5.234 0.090 5.387C0.090 5.387 0.826 6.659 0.826 6.659C0.826 6.659 0.090 7.931 0.090 7.931C0.046 8.007 0.017 8.091 0.006 8.178C-0.006 8.264 0.000 8.353 0.023 8.437ZM6.658 7.325C4.338 7.325 3.992 6.073 3.992 5.325C3.992 4.467 4.678 3.603 5.992 3.382C5.992 3.382 5.992 2.667 5.992 2.667C5.992 2.667 7.325 2.667 7.325 2.667C7.325 2.667 7.325 3.406 7.325 3.406C8.481 3.679 8.925 4.641 8.925 5.325C8.925 5.325 8.258 5.325 8.258 5.325C8.258 5.325 7.592 5.337 7.592 5.337C7.582 5.084 7.448 4.659 6.658 4.659C5.792 4.659 5.325 5.002 5.325 5.325C5.325 5.575 5.325 5.992 6.658 5.992C8.978 5.992 9.325 7.245 9.325 7.992C9.325 8.850 8.639 9.714 7.325 9.935C7.325 9.935 7.325 10.659 7.325 10.659C7.325 10.659 5.992 10.659 5.992 10.659C5.992 10.659 5.992 9.939 5.992 9.939C4.432 9.694 3.992 8.603 3.992 7.992C3.992 7.992 5.325 7.992 5.325 7.992C5.332 8.087 5.431 8.659 6.658 8.659C7.578 8.659 7.992 8.269 7.992 7.992C7.992 7.775 7.992 7.325 6.658 7.325Z"

function ExpenseMark({ src }: { src?: string }) {
  if (src) {
    return (
      <span className="inline-flex size-10 shrink-0 overflow-hidden rounded-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          className="size-full object-cover object-center"
        />
      </span>
    )
  }

  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-success text-button-primary">
      <svg viewBox="0 0 13.32 13.32" className="size-5" aria-hidden>
        <path d={SEAL_PATH} fill="currentColor" fillRule="nonzero" />
      </svg>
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
