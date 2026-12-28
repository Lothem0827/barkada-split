"use client"

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react"

import { t } from "@/lib/i18n"
import { activeIndexFor, stepIndex, swipeDirection } from "@/lib/swipe"
import type { Lang } from "@/lib/types"
import { cn } from "cn"

export type QuickActionCarouselItem = { key: string; node: ReactNode }

/**
 * One full-width quick-action card with swipeable content and dot indicators.
 * The card frame stays put while the slides move under it, and its height
 * animates to the active slide.
 */
export function QuickActionsCarousel({
  items,
  lang,
  label,
}: {
  items: QuickActionCarouselItem[]
  lang: Lang
  label: string
}) {
  const count = items.length
  const keys = items.map((item) => item.key)
  const keysSignature = keys.join("|")

  const [active, setActive] = useState<{ key: string | null; index: number }>(() => ({
    key: keys[0] ?? null,
    index: 0,
  }))
  const resolvedIndex = activeIndexFor(keys, active.key, active.index)

  const viewportRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<Array<HTMLDivElement | null>>([])
  const pointerRef = useRef({
    id: -1,
    startX: 0,
    startY: 0,
    startedAt: 0,
    horizontal: false,
  })
  const suppressClickRef = useRef(false)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)

  function goTo(index: number) {
    const next = stepIndex(0, index, count)
    if (next === resolvedIndex) return
    setActive({ key: keys[next] ?? null, index: next })
  }

  function goBy(delta: number) {
    const next = stepIndex(resolvedIndex, delta, count)
    if (next === resolvedIndex) return
    setActive({ key: keys[next] ?? null, index: next })
  }

  // Keep the viewport height matched to the active slide (animates via CSS).
  useEffect(() => {
    const viewport = viewportRef.current
    const slide = slideRefs.current[resolvedIndex]
    if (!viewport || !slide) return
    const apply = (height: number) => {
      viewport.style.height = `${Math.round(height)}px`
    }
    apply(slide.getBoundingClientRect().height)
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) apply(entry.contentRect.height)
    })
    observer.observe(slide)
    return () => observer.disconnect()
  }, [resolvedIndex, keysSignature])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (count <= 1) return
    if (event.pointerType === "mouse" && event.button !== 0) return
    suppressClickRef.current = false
    pointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      horizontal: false,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const pointer = pointerRef.current
    if (pointer.id !== event.pointerId) return
    const dx = event.clientX - pointer.startX
    const dy = event.clientY - pointer.startY
    if (!pointer.horizontal) {
      if (Math.abs(dx) < 8) return
      if (Math.abs(dx) <= Math.abs(dy) * 1.2) {
        pointer.id = -1
        return
      }
      pointer.horizontal = true
      suppressClickRef.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    let next = dx
    if ((resolvedIndex === 0 && dx > 0) || (resolvedIndex === count - 1 && dx < 0)) {
      next = dx * 0.35
    }
    setDragX(next)
  }

  function finishPointer(event: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const pointer = pointerRef.current
    if (pointer.id !== event.pointerId) return
    pointer.id = -1
    const wasHorizontal = pointer.horizontal
    pointer.horizontal = false
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      // Pointer capture may already be released by the browser.
    }
    if (!wasHorizontal) return
    const dx = event.clientX - pointer.startX
    const dy = event.clientY - pointer.startY
    const elapsedMs = Math.max(1, performance.now() - pointer.startedAt)
    const width = viewportRef.current?.clientWidth ?? 0
    const direction = cancelled ? 0 : swipeDirection({ dx, dy, width, elapsedMs })
    setDragging(false)
    setDragX(0)
    if (direction !== 0) goBy(direction)
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (count <= 1) return
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      goBy(-1)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      goBy(1)
    }
  }

  if (!count) return null

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={count > 1 ? 0 : undefined}
      onKeyDown={onKeyDown}
      className="relative w-full overflow-hidden rounded-4xl bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {count > 1 ? (
        <div className="flex items-center justify-center gap-1 px-6 pt-3">
          {items.map((item, index) => {
            const isActive = index === resolvedIndex
            return (
              <button
                key={item.key}
                type="button"
                aria-label={t(lang, "quickActionN")
                  .replace("{n}", String(index + 1))
                  .replace("{total}", String(count))}
                aria-current={isActive ? "true" : undefined}
                onClick={() => goTo(index)}
                className="group flex h-5 items-center justify-center px-0.5 outline-none"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none",
                    isActive
                      ? "w-5 bg-brand"
                      : "w-1.5 bg-border group-hover:bg-muted-foreground/50 group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
                  )}
                />
              </button>
            )
          })}
        </div>
      ) : null}

      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onClickCapture={onClickCapture}
        onDragStart={(event) => event.preventDefault()}
        style={{ touchAction: "pan-y" }}
        className="relative w-full touch-pan-y overflow-hidden transition-[height] duration-200 ease-out select-none motion-reduce:transition-none"
      >
        <div
          className={cn(
            "flex items-stretch will-change-transform",
            dragging
              ? null
              : "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
          )}
          style={{
            transform: `translate3d(calc(${-resolvedIndex * 100}% + ${dragX}px), 0, 0)`,
            transition: dragging ? "none" : undefined,
          }}
        >
          {items.map((item, index) => (
            <div
              key={item.key}
              ref={(node) => {
                slideRefs.current[index] = node
              }}
              inert={index !== resolvedIndex ? true : undefined}
              className="w-full shrink-0"
            >
              {item.node}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
