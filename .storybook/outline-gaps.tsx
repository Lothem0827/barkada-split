import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"

type Gap = {
  key: string
  x: number
  y: number
  size: number
}

type ReactFiber = {
  type: unknown
  return: ReactFiber | null
}

type ElementInfo = {
  label: string
  subtitle?: string
  rect: DOMRect
}

function isMeasurable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false
  const style = getComputedStyle(element)
  if (
    style.display === "none" ||
    style.display === "inline" ||
    style.display === "contents"
  )
    return false
  if (style.visibility === "hidden") return false
  if (style.position === "absolute" || style.position === "fixed") return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function measureGaps(root: HTMLElement): Gap[] {
  const gaps = new Map<string, Gap>()
  const parents: Element[] = [root, ...root.querySelectorAll("*")]
  for (const parent of parents) {
    if (parent.closest("[data-outline-gap-overlay]")) continue
    const children = Array.from(parent.children).filter(isMeasurable)
    for (let index = 0; index < children.length - 1; index++) {
      const a = children[index].getBoundingClientRect()
      const b = children[index + 1].getBoundingClientRect()
      const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      const horizontal = Math.round(b.left - a.right)
      if (yOverlap > 0 && horizontal > 0) {
        const key = `h-${horizontal}-${Math.round(a.right)}-${Math.round(Math.max(a.top, b.top))}`
        gaps.set(key, {
          key,
          x: a.right + horizontal / 2,
          y: Math.max(a.top, b.top) + yOverlap / 2,
          size: horizontal,
        })
      }
      const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const vertical = Math.round(b.top - a.bottom)
      if (xOverlap > 0 && vertical > 0) {
        const key = `v-${vertical}-${Math.round(Math.max(a.left, b.left))}-${Math.round(a.bottom)}`
        gaps.set(key, {
          key,
          x: Math.max(a.left, b.left) + xOverlap / 2,
          y: a.bottom + vertical / 2,
          size: vertical,
        })
      }
    }
  }
  return Array.from(gaps.values())
}

function getFiber(element: Element): ReactFiber | null {
  const key = Object.keys(element).find((name) =>
    name.startsWith("__reactFiber$")
  )
  if (!key) return null
  return (
    (element as unknown as Record<string, ReactFiber | undefined>)[key] ?? null
  )
}

function fiberTypeName(type: unknown): string | undefined {
  if (typeof type === "function") {
    const component = type as { displayName?: string; name?: string }
    return component.displayName || component.name || undefined
  }
  if (type && typeof type === "object") {
    const wrapper = type as {
      displayName?: string
      type?: unknown
      render?: unknown
    }
    if (wrapper.displayName) return wrapper.displayName
    if (wrapper.type) return fiberTypeName(wrapper.type)
    if (wrapper.render) return fiberTypeName(wrapper.render)
  }
  return undefined
}

function nearestComponentName(element: Element) {
  let fiber = getFiber(element)
  while (fiber) {
    const name = fiberTypeName(fiber.type)
    if (name) return name
    fiber = fiber.return
  }
  return undefined
}

function describeElement(element: HTMLElement): ElementInfo {
  const component = nearestComponentName(element)
  const tag = element.tagName.toLowerCase()
  const slot = element.getAttribute("data-slot")
  const label = component ? `<${component}>` : tag
  const subtitle = component
    ? [tag, slot && `data-slot="${slot}"`].filter(Boolean).join(" · ")
    : slot
      ? `data-slot="${slot}"`
      : undefined
  return { label, subtitle, rect: element.getBoundingClientRect() }
}

function targetAt(
  root: HTMLElement,
  overlay: HTMLDivElement | null,
  x: number,
  y: number
): HTMLElement | null {
  const previous = overlay?.style.pointerEvents
  if (overlay) overlay.style.pointerEvents = "none"
  const elements = document.elementsFromPoint(x, y)
  if (overlay && previous !== undefined) overlay.style.pointerEvents = previous
  return (
    elements.find(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        (element === root || root.contains(element))
    ) ?? null
  )
}

function highlightStyle(rect: DOMRect, selected: boolean): CSSProperties {
  return {
    position: "fixed",
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    border: selected ? "2px solid #029cfd" : "1px solid #029cfd",
    background: selected
      ? "rgba(2, 156, 253, 0.12)"
      : "rgba(2, 156, 253, 0.05)",
    boxSizing: "border-box",
  }
}

function labelStyle(rect: DOMRect): CSSProperties {
  return {
    position: "fixed",
    left: Math.max(4, rect.left),
    top: rect.top > 26 ? rect.top - 24 : rect.top + 4,
  }
}

export function OutlineGapLabels({
  root,
}: {
  root: RefObject<HTMLElement | null>
}) {
  const [gaps, setGaps] = useState<Gap[]>([])
  const [hovered, setHovered] = useState<HTMLElement | null>(null)
  const [selected, setSelected] = useState<HTMLElement | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const copyTimer = useRef<number | undefined>(undefined)
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = root.current
    if (!element) return
    let frame = 0
    const update = () => setGaps(measureGaps(element))
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    const resizeObserver = new ResizeObserver(schedule)
    const observeAll = () => {
      resizeObserver.disconnect()
      resizeObserver.observe(element)
      element
        .querySelectorAll("*")
        .forEach((node) => resizeObserver.observe(node))
    }
    observeAll()
    const mutationObserver = new MutationObserver(() => {
      observeAll()
      schedule()
    })
    mutationObserver.observe(element, { childList: true, subtree: true })
    window.addEventListener("resize", schedule)
    window.addEventListener("scroll", schedule, true)
    schedule()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null)
        setCopied(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener("resize", schedule)
      window.removeEventListener("scroll", schedule, true)
      window.removeEventListener("keydown", onKeyDown)
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
    }
  }, [root])

  if (typeof document === "undefined") return null

  const hoveredInfo =
    hovered && hovered.isConnected ? describeElement(hovered) : null
  const selectedInfo =
    selected && selected.isConnected ? describeElement(selected) : null

  const inspect = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const element = root.current
    if (!element) return
    const target = targetAt(
      element,
      overlayRef.current,
      event.clientX,
      event.clientY
    )
    if (!target) return
    setSelected(target)
    setHovered(target)
    const { label } = describeElement(target)
    setCopied(label)
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(null), 1200)
    void navigator.clipboard?.writeText(label).catch(() => undefined)
  }

  const hoveredStyle = hoveredInfo
    ? highlightStyle(hoveredInfo.rect, false)
    : null
  const selectedStyle = selectedInfo
    ? highlightStyle(selectedInfo.rect, true)
    : null

  return createPortal(
    <div
      ref={overlayRef}
      data-outline-gap-overlay
      className="fixed inset-0 z-[2147483647] cursor-crosshair font-mono text-[10px] leading-none font-semibold text-white select-none"
      onPointerMove={(event) => {
        const element = root.current
        if (!element) return
        setHovered(
          targetAt(element, overlayRef.current, event.clientX, event.clientY)
        )
      }}
      onPointerLeave={() => setHovered(null)}
      onClick={inspect}
    >
      <div className="pointer-events-none absolute inset-0">
        {gaps.map((gap) => (
          <span
            key={gap.key}
            style={{
              left: gap.x,
              top: gap.y,
              transform: "translate(-50%, -50%)",
              background: "rgba(17, 24, 39, 0.92)",
              padding: "2px 4px",
              borderRadius: 4,
              whiteSpace: "nowrap",
            }}
            className="absolute"
          >
            {gap.size}px
          </span>
        ))}
        {hoveredInfo ? <div style={hoveredStyle ?? undefined} /> : null}
        {selectedInfo ? <div style={selectedStyle ?? undefined} /> : null}
        {hoveredInfo && hovered !== selected ? (
          <span
            style={{
              ...labelStyle(hoveredInfo.rect),
              background: "rgba(17, 24, 39, 0.92)",
              padding: "4px 6px",
              borderRadius: 4,
              whiteSpace: "nowrap",
            }}
            className="absolute"
          >
            {hoveredInfo.label}
            {hoveredInfo.subtitle ? (
              <span className="ml-1.5 font-normal text-white/60">
                {hoveredInfo.subtitle}
              </span>
            ) : null}
          </span>
        ) : null}
        {selectedInfo ? (
          <span
            style={{
              ...labelStyle(selectedInfo.rect),
              background: "rgba(2, 156, 253, 0.95)",
              padding: "4px 6px",
              borderRadius: 4,
              whiteSpace: "nowrap",
            }}
            className="absolute"
          >
            {selectedInfo.label}
            {copied === selectedInfo.label ? (
              <span className="ml-1.5 font-normal text-white/80">copied</span>
            ) : null}
            {selectedInfo.subtitle ? (
              <span className="ml-1.5 font-normal text-white/70">
                {selectedInfo.subtitle}
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>,
    document.body
  )
}
