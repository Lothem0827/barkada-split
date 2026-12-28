"use client"

import { useCallback, useSyncExternalStore } from "react"

export type ImageLoadStatus = "idle" | "queued" | "loading" | "loaded" | "error"

const MAX_CONCURRENT = 3
const statuses = new Map<string, ImageLoadStatus>()
const listeners = new Map<string, Set<() => void>>()
const queue: string[] = []
let active = 0

function notify(url: string) {
  listeners.get(url)?.forEach((listener) => listener())
}

function setStatus(url: string, status: ImageLoadStatus) {
  statuses.set(url, status)
  notify(url)
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length) {
    const url = queue.shift()!
    if (statuses.get(url) !== "queued") continue
    setStatus(url, "loading")
    active += 1
    const img = new Image()
    img.decoding = "async"
    if ("fetchPriority" in img) img.fetchPriority = "low"
    img.onload = () => {
      active -= 1
      setStatus(url, "loaded")
      pump()
    }
    img.onerror = () => {
      active -= 1
      setStatus(url, "error")
      pump()
    }
    img.src = url
  }
}

export function requestImage(url: string) {
  if (!url) return
  const current = statuses.get(url)
  if (current === "loaded" || current === "loading" || current === "queued" || current === "error") return
  setStatus(url, "queued")
  queue.push(url)
  pump()
}

export function imageStatus(url: string | null | undefined): ImageLoadStatus {
  if (!url) return "idle"
  return statuses.get(url) ?? "idle"
}

function subscribe(url: string | null | undefined, callback: () => void) {
  if (!url) return () => {}
  let set = listeners.get(url)
  if (!set) {
    set = new Set()
    listeners.set(url, set)
  }
  set.add(callback)
  return () => {
    set?.delete(callback)
    if (set && !set.size) listeners.delete(url)
  }
}

export function useImageStatus(url: string | null | undefined): ImageLoadStatus {
  const subscribeFn = useCallback((callback: () => void) => subscribe(url, callback), [url])
  const getSnapshot = useCallback(() => imageStatus(url), [url])
  return useSyncExternalStore(subscribeFn, getSnapshot, getSnapshot)
}
