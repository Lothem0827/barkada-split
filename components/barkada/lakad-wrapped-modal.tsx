"use client"

import { DesignIcon } from "@/components/design-system/icons"

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import { PauseIcon, PlayIcon } from "lucide-react"

import { TallyMascot } from "@/components/barkada/tally-mascot"
import { WrappedCard } from "@/components/barkada/wrapped-card"
import { WrappedStorySlide } from "@/components/barkada/wrapped-story-slides"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { wrappedShareText } from "@/lib/activity"
import { cycleWrappedRoast, wrappedRoastSeed } from "@/lib/companion-ai"
import { compressImagePair, WRAPPED_THUMB_MAX } from "@/lib/image-utils"
import { t } from "@/lib/i18n"
import { inviteUrl } from "@/lib/join-code"
import { shareOrCopy } from "@/lib/snapshot"
import { useBarkada } from "@/lib/store"
import { type ShotRatio, type Trip } from "@/lib/types"
import { wrappedSlideIsDark, wrappedStorySlides } from "@/lib/wrapped-story"
import { cn } from "cn"

function containBox(pw: number, ph: number, rw: number, rh: number) {
  if (pw / ph > rw / rh) {
    const h = ph
    return { w: (h * rw) / rh, h }
  }
  const w = pw
  return { w, h: (w * rh) / rw }
}

function ShotStage({ ratio, children }: { ratio: ShotRatio; children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0, scale: 1 })
  const landscape = ratio === "45"
  const rw = landscape ? 4 : 9
  const rh = landscape ? 5 : 16
  const padX = landscape ? 0.07 : 0.06
  const padY = landscape ? 0.04 : 0.07

  useLayoutEffect(() => {
    function measure() {
      const host = hostRef.current
      const card = cardRef.current
      if (!host || !card) return
      const pw = host.clientWidth
      const ph = host.clientHeight
      if (!pw || !ph) return
      const { w, h } = containBox(pw, ph, rw, rh)
      const innerW = w * (1 - padX * 2)
      const innerH = h * (1 - padY * 2)
      const naturalW = card.scrollWidth || innerW
      const naturalH = card.scrollHeight || innerH
      const scale = Math.min(1, innerW / naturalW, innerH / Math.max(naturalH, 1))
      const next = {
        w: Math.round(w),
        h: Math.round(h),
        scale: Math.round(scale * 1000) / 1000,
      }
      setBox((prev) =>
        prev.w === next.w && prev.h === next.h && prev.scale === next.scale ? prev : next
      )
    }

    const host = hostRef.current
    const card = cardRef.current
    if (!host || !card) return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    ro.observe(card)
    return () => ro.disconnect()
  }, [padX, padY, rh, rw])

  return (
    <div ref={hostRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div
        className="relative overflow-hidden bg-muted/40"
        style={{
          width: box.w ? box.w : "100%",
          height: box.h ? box.h : "100%",
        }}
      >
        <div
          className="absolute overflow-hidden"
          style={{
            left: `${padX * 100}%`,
            right: `${padX * 100}%`,
            top: `${padY * 100}%`,
            bottom: `${padY * 100}%`,
          }}
        >
          <div
            ref={cardRef}
            className="h-full w-full origin-top"
            style={{ transform: `scale(${box.scale})` }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

function isStoryStop(target: EventTarget | null) {
  return target instanceof Element && !!target.closest("button, a, input, textarea, [data-story-stop]")
}

export function LakadWrappedModal({
  trip,
  open,
  onClose,
  onCopy,
}: {
  trip: Trip | null
  open: boolean
  onClose: () => void
  onCopy: (text: string, label: string) => boolean | void | Promise<boolean | void>
}) {
  if (!open || !trip) return null
  return <LakadWrappedStory key={trip.id} trip={trip} onClose={onClose} onCopy={onCopy} />
}

function LakadWrappedStory({
  trip,
  onClose,
  onCopy,
}: {
  trip: Trip
  onClose: () => void
  onCopy: (text: string, label: string) => boolean | void | Promise<boolean | void>
}) {
  const { state, now, setTripPhotos } = useBarkada()
  const { lang } = state
  const [shot, setShot] = useState(false)
  const [shotRatio, setShotRatio] = useState<ShotRatio>("916")
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [holdPaused, setHoldPaused] = useState(false)
  const [roastSeed, setRoastSeed] = useState(() => wrappedRoastSeed(trip.id))
  const photoRef = useRef<HTMLInputElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const holdTimer = useRef<number | null>(null)
  const pointer = useRef({ x: 0, y: 0, t: 0, held: false, swiped: false })
  const picking = useRef(false)
  const ignoreGesture = useRef(false)
  const suppressClick = useRef(false)

  const slides = wrappedStorySlides(trip, now)
  const safeIndex = Math.min(index, Math.max(slides.length - 1, 0))
  const slideId = slides[safeIndex] ?? "intro"
  const last = slides.length > 0 && safeIndex >= slides.length - 1
  const dark = wrappedSlideIsDark(slideId)
  const storyPaused = paused || holdPaused || shot

  const goTo = useCallback(
    (next: number) => {
      if (!slides.length) return
      setIndex(Math.max(0, Math.min(slides.length - 1, next)))
    },
    [slides.length]
  )

  const goNext = useCallback(() => {
    if (last) return
    goTo(safeIndex + 1)
  }, [goTo, safeIndex, last])

  const goPrev = useCallback(() => {
    goTo(safeIndex - 1)
  }, [goTo, safeIndex])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (shot) setShot(false)
        else onClose()
        return
      }
      if (shot) return
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault()
        goNext()
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        goPrev()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [shot, onClose, goNext, goPrev])

  useEffect(() => {
    function onFocus() {
      if (!picking.current) return
      picking.current = false
      setPaused(false)
    }
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [])

  const tripLive = trip

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  async function shareWrapped() {
    const url = inviteUrl(tripLive.joinCode)
    const message = wrappedShareText(tripLive, now)
    const result = await shareOrCopy(url, tripLive.name + " Wrapped", message)
    if (result === "copied" || result === "shared") notify(t(lang, "wrappedShared"))
    else if (result === "manual") await onCopy(message, t(lang, "wrappedShared"))
  }

  function openPhotoPicker() {
    picking.current = true
    setPaused(true)
    photoRef.current?.click()
  }

  function onNewRoast() {
    setRoastSeed(cycleWrappedRoast(tripLive.id))
    setPaused(true)
  }

  function clearHoldTimer() {
    if (holdTimer.current != null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (shot) return
    suppressClick.current = false
    if (isStoryStop(event.target)) {
      ignoreGesture.current = true
      return
    }
    ignoreGesture.current = false
    pointer.current = { x: event.clientX, y: event.clientY, t: Date.now(), held: false, swiped: false }
    clearHoldTimer()
    holdTimer.current = window.setTimeout(() => {
      pointer.current.held = true
      setHoldPaused(true)
    }, 180)
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (shot) return
    clearHoldTimer()
    if (ignoreGesture.current || isStoryStop(event.target)) {
      ignoreGesture.current = false
      suppressClick.current = true
      setHoldPaused(false)
      pointer.current.held = false
      return
    }
    const start = pointer.current
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) pointer.current.swiped = Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)
    if (start.held) {
      suppressClick.current = true
      setHoldPaused(false)
      pointer.current.held = false
      return
    }
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      pointer.current.swiped = true
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  function onPointerCancel() {
    clearHoldTimer()
    setHoldPaused(false)
    pointer.current.held = false
    ignoreGesture.current = false
  }

  function onStageClick(event: React.MouseEvent<HTMLDivElement>) {
    if (suppressClick.current || ignoreGesture.current) {
      suppressClick.current = false
      ignoreGesture.current = false
      pointer.current.swiped = false
      return
    }
    const moved =
      Math.abs(event.clientX - pointer.current.x) > 10 || Math.abs(event.clientY - pointer.current.y) > 10
    if (shot || isStoryStop(event.target) || pointer.current.held || pointer.current.swiped || moved) {
      pointer.current.swiped = false
      return
    }
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = (event.clientX - rect.left) / rect.width
    if (ratio < 0.35) goPrev()
    else goNext()
  }

  const slide = (
    <WrappedStorySlide
      id={slideId}
      trip={tripLive}
      now={now}
      lang={lang}
      seed={roastSeed}
      interactive={!shot}
      chrome={!shot}
      onAddPhotos={openPhotoPicker}
      onNewRoast={onNewRoast}
    />
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, "wrapped")}
      data-wrapped-slide={slideId}
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-icon-dark-fill md:items-center md:p-6"
    >
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(event) => {
          const files = [...(event.target.files || [])]
          event.target.value = ""
          picking.current = false
          void (async () => {
            const urls = [...(tripLive.wrappedPhotos || [])]
            const photoThumbs: Record<string, string> = { ...(tripLive.photoThumbs || {}) }
            for (const file of files) {
              if (urls.length >= 4) break
              try {
                const pair = await compressImagePair(file, 800, WRAPPED_THUMB_MAX)
                urls.push(pair.url)
                if (pair.url.startsWith("https://")) photoThumbs[pair.url] = pair.thumbUrl
              } catch {
                toast.add({ title: t(lang, "photoFailed"), timeout: 1800 })
              }
            }
            setTripPhotos(
              {
                wrappedPhotos: urls.slice(0, 4),
                coverPhotoUrl: tripLive.coverPhotoUrl || urls[0] || null,
                photoThumbs,
              },
              tripLive.id
            )
            setPaused(false)
          })()
        }}
      />

      {shot ? (
        <div className="mx-auto flex h-dvh min-h-0 w-full flex-col items-center gap-3 px-4 pt-safe pb-safe md:max-w-story">
          <ShotStage ratio={slideId === "receipt" ? shotRatio : "916"}>
            {slideId === "receipt" ? (
              <WrappedCard trip={tripLive} now={now} lang={lang} interactive={false} />
            ) : (
              <div className="aspect-story h-full min-h-96 w-full overflow-hidden">{slide}</div>
            )}
          </ShotStage>
          <div className="flex shrink-0 flex-wrap justify-center gap-2">
            <Button
              className="h-11"
              variant={shotRatio === "916" ? "default" : "outline"}
              onClick={() => setShotRatio("916")}
            >
              {t(lang, "story")}
            </Button>
            {slideId === "receipt" ? (
              <Button
                className="h-11"
                variant={shotRatio === "45" ? "default" : "outline"}
                onClick={() => setShotRatio("45")}
              >
                {t(lang, "post")}
              </Button>
            ) : null}
            <Button className="h-11" variant="outline" onClick={() => void shareWrapped()}>
              <DesignIcon name="share" data-icon="inline-start" />
              {t(lang, "shareWrapped")}
            </Button>
            <Button className="h-11" variant="ghost" onClick={() => setShot(false)}>
              {t(lang, "exitShot")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative flex h-dvh w-full flex-col overflow-hidden md:h-full md:max-w-story md:rounded-story">
          <div
            ref={stageRef}
            className="relative min-h-0 flex-1 touch-pan-y select-none"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onClick={onStageClick}
          >
            {slide}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-safe">
              <div className="flex gap-1">
                {slides.map((id, i) => (
                  <div
                    key={id}
                    className={cn(
                      "h-1 flex-1 overflow-hidden rounded-full",
                      dark ? "bg-icon-light-fill/30" : "bg-icon-dark-fill/20"
                    )}
                  >
                    <div
                      className={cn(
                        "h-full origin-left rounded-full",
                        dark ? "bg-icon-light-fill" : "bg-brand-strong",
                        i < safeIndex && "w-full",
                        i > safeIndex && "w-0",
                        i === safeIndex && "wrapped-story-progress w-full",
                        i === safeIndex && storyPaused && "wrapped-story-progress-paused"
                      )}
                      style={i === safeIndex ? undefined : { transform: i < safeIndex ? "scaleX(1)" : "scaleX(0)" }}
                      onAnimationEnd={i === safeIndex && !last ? goNext : undefined}
                    />
                  </div>
                ))}
              </div>
              <div className="pointer-events-auto mt-3 flex items-center gap-2">
                <TallyMascot size={40} className="size-8 rounded-lg" />
                <p
                  className={cn(
                    "min-w-0 flex-1 truncate font-heading text-sm font-bold",
                    dark ? "text-icon-light-fill" : "text-text-heading"
                  )}
                >
                  tally
                </p>
                <Button
                  type="button"
                  size="md"
                  variant="ghost"
                  data-story-stop=""
                  className={cn(
                    "size-9 rounded-full px-0",
                    dark ? "bg-icon-light-fill/15 text-icon-light-fill" : "bg-icon-dark-fill/10 text-text-heading"
                  )}
                  aria-label={paused ? t(lang, "wrappedPlay") : t(lang, "wrappedPause")}
                  onClick={(event) => {
                    event.stopPropagation()
                    setPaused((value) => !value)
                  }}
                >
                  {paused ? <PlayIcon /> : <PauseIcon />}
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="ghost"
                  data-story-stop=""
                  className={cn(
                    "size-9 rounded-full px-0",
                    dark ? "bg-icon-light-fill/15 text-icon-light-fill" : "bg-icon-dark-fill/10 text-text-heading"
                  )}
                  aria-label={t(lang, "wrappedClose")}
                  onClick={(event) => {
                    event.stopPropagation()
                    onClose()
                  }}
                >
                  <DesignIcon name="close" />
                </Button>
              </div>
            </div>
            <div className="sr-only">
              <button type="button" onClick={goPrev}>
                {t(lang, "wrappedPrev")}
              </button>
              <button type="button" onClick={goNext}>
                {t(lang, "wrappedNext")}
              </button>
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 pt-2 pb-safe">
            <Button
              type="button"
              data-story-stop=""
              className={cn(
                "pointer-events-auto min-h-11 min-w-48",
                dark ? "bg-card text-brand-strong hover:bg-card/90" : ""
              )}
              onClick={(event) => {
                event.stopPropagation()
                setShotRatio("916")
                setShot(true)
              }}
            >
              <DesignIcon name="share" data-icon="inline-start" />
              {t(lang, "shareThisSlide")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              data-story-stop=""
              className={cn(
                "pointer-events-auto min-h-8",
                dark ? "text-icon-light-fill" : "text-text-heading"
              )}
              onClick={(event) => {
                event.stopPropagation()
                void shareWrapped()
              }}
            >
              {t(lang, "shareWrapped")}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
