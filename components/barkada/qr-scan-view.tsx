"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { useEffect, useRef, useState } from "react"
import { CameraIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { Lang } from "@/lib/types"

type JsQrFn = typeof import("jsqr").default

let jsQrPromise: Promise<JsQrFn> | null = null

function loadJsQr() {
  if (!jsQrPromise) jsQrPromise = import("jsqr").then((mod) => mod.default)
  return jsQrPromise
}

type BarcodeHit = { rawValue?: string }
type BarcodeDetectorLike = {
  detect: (source: CanvasImageSource) => Promise<BarcodeHit[]>
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike

function createDetector(): BarcodeDetectorLike | null {
  if (typeof window === "undefined") return null
  const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  if (!Ctor) return null
  try {
    return new Ctor({ formats: ["qr_code"] })
  } catch {
    return null
  }
}

function cameraBlockReason(lang: Lang): string | null {
  if (typeof window === "undefined") return null
  if (!window.isSecureContext) return t(lang, "joinScanInsecure")
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return t(lang, "joinScanUnavailable")
  }
  return null
}

/**
 * Live camera QR scanner: uses the native BarcodeDetector when available and
 * falls back to jsQR on canvas frames. Cleans up the camera on unmount.
 */
export function QrScanView({
  lang,
  onScan,
}: {
  lang: Lang
  /** Return true when the scanned value was handled (e.g. navigating away). */
  onScan: (raw: string) => boolean
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onScanRef = useRef(onScan)
  const blocked = cameraBlockReason(lang)
  const [retry, setRetry] = useState(0)
  const [status, setStatus] = useState<"starting" | "scanning" | "error">(
    blocked ? "error" : "starting"
  )
  const [error, setError] = useState(blocked ?? "")

  useEffect(() => {
    onScanRef.current = onScan
  })

  useEffect(() => {
    if (blocked) return
    let cancelled = false
    let stream: MediaStream | null = null
    let videoEl: HTMLVideoElement | null = null
    let timer: number | null = null
    let decoding = false
    let lastRejected = ""
    let lastRejectedAt = 0
    let detector: BarcodeDetectorLike | null = null
    let detectorChecked = false

    const stopStream = () => {
      stream?.getTracks().forEach((track) => track.stop())
      stream = null
    }

    const readFrame = async (video: HTMLVideoElement) => {
      if (!detectorChecked) {
        detectorChecked = true
        detector = createDetector()
      }
      if (detector) {
        try {
          const hits = await detector.detect(video)
          const value = hits.find((hit) => typeof hit.rawValue === "string")?.rawValue
          if (value) return value
        } catch {
          detector = null
        }
      }
      const canvas = canvasRef.current
      const ctx = canvas?.getContext("2d", { willReadFrequently: true })
      if (!canvas || !ctx || !video.videoWidth || !video.videoHeight) return ""
      const maxSide = 720
      const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
      const width = Math.max(1, Math.round(video.videoWidth * scale))
      const height = Math.max(1, Math.round(video.videoHeight * scale))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.drawImage(video, 0, 0, width, height)
      const pixels = ctx.getImageData(0, 0, width, height)
      const jsQr = await loadJsQr()
      return (
        jsQr(pixels.data, pixels.width, pixels.height, {
          inversionAttempts: "attemptBoth",
        })?.data ?? ""
      )
    }

    const tick = async () => {
      if (cancelled) return
      const video = videoRef.current
      if (!decoding && video && video.readyState >= 2) {
        decoding = true
        try {
          const raw = await readFrame(video)
          if (raw && !cancelled) {
            const now = Date.now()
            const isRepeat = raw === lastRejected && now - lastRejectedAt < 2500
            if (!isRepeat && onScanRef.current(raw)) {
              stopStream()
              return
            }
            if (!isRepeat) {
              lastRejected = raw
              lastRejectedAt = now
            }
          }
        } catch {
          // Ignore a bad frame and try again on the next tick.
        } finally {
          decoding = false
        }
      }
      if (!cancelled) timer = window.setTimeout(() => void tick(), 140)
    }

    async function start() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        })
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop())
          return
        }
        stream = media
        const video = videoRef.current
        if (!video) {
          stopStream()
          return
        }
        videoEl = video
        video.srcObject = media
        try {
          await video.play()
        } catch {
          // Some browsers reject play() even with muted + playsInline; frames still arrive.
        }
        if (cancelled) return
        setStatus("scanning")
        timer = window.setTimeout(() => void tick(), 250)
      } catch (err) {
        if (cancelled) return
        const name = err instanceof DOMException ? err.name : ""
        const key =
          name === "NotAllowedError" || name === "SecurityError"
            ? "joinScanDenied"
            : "joinScanUnavailable"
        setStatus("error")
        setError(t(lang, key))
      }
    }

    void start()
    return () => {
      cancelled = true
      if (timer != null) window.clearTimeout(timer)
      stopStream()
      if (videoEl) videoEl.srcObject = null
    }
  }, [blocked, lang, retry])

  function tryAgain() {
    setStatus("starting")
    setError("")
    setRetry((value) => value + 1)
  }

  return (
    <div className="relative aspect-square w-full max-w-xs self-center overflow-hidden rounded-3xl bg-black">
      <video
        ref={videoRef}
        className="size-full object-cover"
        aria-label={t(lang, "joinScanTitle")}
        playsInline
        muted
        autoPlay
      />
      <canvas ref={canvasRef} className="hidden" aria-hidden />
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-[14%]">
          <span className="absolute top-0 left-0 size-7 rounded-tl-lg border-t-4 border-l-4 border-white" />
          <span className="absolute top-0 right-0 size-7 rounded-tr-lg border-t-4 border-r-4 border-white" />
          <span className="absolute bottom-0 left-0 size-7 rounded-bl-lg border-b-4 border-l-4 border-white" />
          <span className="absolute right-0 bottom-0 size-7 rounded-br-lg border-r-4 border-b-4 border-white" />
          {status === "scanning" ? (
            <span className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 animate-pulse rounded-full bg-brand shadow-[0_0_12px_2px_var(--color-brand)]" />
          ) : null}
        </div>
      </div>
      {status === "starting" ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-xs font-semibold text-white"
          role="status"
        >
          <CameraIcon className="size-6 animate-pulse" aria-hidden />
          {t(lang, "joinScanStarting")}
        </div>
      ) : null}
      {status === "error" ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 text-center text-xs leading-relaxed font-medium text-white"
          role="alert"
        >
          <DesignIcon name="qr" className="size-7" aria-hidden />
          <span>{error}</span>
          {!blocked ? (
            <Button type="button" size="sm" variant="outline" onClick={tryAgain}>
              {t(lang, "joinScanRetry")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
