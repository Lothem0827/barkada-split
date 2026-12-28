"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"

import { requestImage, useImageStatus } from "@/lib/image-loader"
import { cn } from "cn"

type DeferredImageProps = {
  src?: string | null
  alt?: string
  className?: string
  style?: CSSProperties
}

function DeferredImageInner({ src, alt = "", className, style }: DeferredImageProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shouldLoad, setShouldLoad] = useState(false)

  useEffect(() => {
    if (!src) return
    const el = ref.current
    if (!el) return
    let cancelled = false
    let idleId: number | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let frame: number | null = null
    let observer: IntersectionObserver | null = null

    const schedule = () => {
      if (cancelled) return
      // Let expenses paint first, then start downloading thumbnails in the background.
      frame = requestAnimationFrame(() => {
        frame = null
        if (cancelled) return
        if (typeof requestIdleCallback === "function") {
          idleId = requestIdleCallback(() => {
            if (!cancelled) setShouldLoad(true)
          }, { timeout: 400 })
        } else {
          timer = setTimeout(() => {
            if (!cancelled) setShouldLoad(true)
          }, 16)
        }
      })
    }

    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect()
            observer = null
            schedule()
          }
        },
        { rootMargin: "250px" }
      )
      observer.observe(el)
    } else {
      schedule()
    }

    return () => {
      cancelled = true
      observer?.disconnect()
      if (idleId !== null && typeof cancelIdleCallback === "function") cancelIdleCallback(idleId)
      if (timer !== null) clearTimeout(timer)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [src])

  const status = useImageStatus(shouldLoad ? src : null)

  useEffect(() => {
    if (!src || !shouldLoad) return
    requestImage(src)
  }, [src, shouldLoad])

  if (!src) return null
  const loaded = status === "loaded"
  const errored = status === "error"

  return (
    <span
      ref={ref}
      style={style}
      className={cn(
        "block overflow-hidden bg-muted",
        !loaded && !errored && "animate-pulse",
        className
      )}
    >
      {loaded ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} decoding="async" className="block size-full object-cover object-center" />
      ) : null}
    </span>
  )
}

/** Thumbnail image that waits for initial paint + viewport proximity, then loads through a small queue. */
export function DeferredImage(props: DeferredImageProps) {
  return <DeferredImageInner key={props.src || ""} {...props} />
}
