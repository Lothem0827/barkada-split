import { peso, totalOf } from "@/lib/calc"
import { photosOf, thumbnailOf, type Expense, type ExpensePhoto, type Trip } from "@/lib/types"

const DATA_MAX = 150_000
const HTTPS_MAX = 500

export const FULL_PHOTO_MAX = 800
export const FULL_PHOTO_QUALITY = 0.72
export const PHOTO_THUMB_MAX = 400
export const WRAPPED_THUMB_MAX = 640
export const PHOTO_THUMB_QUALITY = 0.65

export function isKeepablePhotoUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value) return false
  if (value.startsWith("https://") && value.length <= HTTPS_MAX && !/[\s<>]/.test(value)) return true
  return /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value) && value.length <= DATA_MAX
}

function drawScaled(img: HTMLImageElement, maxDim: number, quality: number) {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height) || 1)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("canvas")
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", quality)
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onerror = () => reject(new Error("decode"))
    img.onload = () => resolve(img)
    img.src = src
  })
}

export function compressImage(file: File, maxDim = FULL_PHOTO_MAX, quality = FULL_PHOTO_QUALITY): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type && !file.type.startsWith("image/")) {
      reject(new Error("not-image"))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("read"))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("decode"))
      img.onload = () => {
        try {
          resolve(drawScaled(img, maxDim, quality))
        } catch (error) {
          reject(error)
        }
      }
      img.src = String(reader.result || "")
    }
    reader.readAsDataURL(file)
  })
}

/** Produce the full image and its thumbnail from a single decode. */
export async function compressImagePair(
  file: File,
  fullMax = FULL_PHOTO_MAX,
  thumbMax = PHOTO_THUMB_MAX
): Promise<{ url: string; thumbUrl: string }> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("not-image")
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("read"))
    reader.onload = () => resolve(String(reader.result || ""))
    reader.readAsDataURL(file)
  })
  const img = await loadImage(source)
  return {
    url: drawScaled(img, fullMax, FULL_PHOTO_QUALITY),
    thumbUrl: drawScaled(img, thumbMax, PHOTO_THUMB_QUALITY),
  }
}

/** Generate a smaller copy from an existing image data URL (used when migrating inline photos). */
export async function shrinkDataUrl(
  dataUrl: string,
  maxDim = PHOTO_THUMB_MAX,
  quality = PHOTO_THUMB_QUALITY
): Promise<string | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null
  try {
    const img = await loadImage(dataUrl)
    return drawScaled(img, maxDim, quality)
  } catch {
    return null
  }
}

export type MemoryPhoto = { url: string; thumbUrl?: string; caption?: string }

export function thumbUrlFor(trip: Trip | undefined, url?: string | null): string | undefined {
  if (!url) return undefined
  const mapped = trip?.photoThumbs?.[url]
  if (mapped) return mapped
  for (const expense of trip?.expenses || []) {
    for (const photo of photosOf(expense)) {
      if (photo.url === url && photo.thumbUrl) return photo.thumbUrl
    }
  }
  return undefined
}

export function memoryPhotosOnExpense(expense: Expense): ExpensePhoto[] {
  return photosOf(expense).filter((photo) => photo.type !== "receipt")
}

export function memoryPhotosOf(trip: Trip): MemoryPhoto[] {
  const seen = new Set<string>()
  const out: MemoryPhoto[] = []
  const push = (url: string | null | undefined, caption?: string, thumbUrl?: string) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    const thumb = thumbUrl || thumbUrlFor(trip, url)
    out.push({ url, ...(thumb ? { thumbUrl: thumb } : {}), ...(caption ? { caption } : {}) })
  }
  push(trip.coverPhotoUrl, undefined, thumbUrlFor(trip, trip.coverPhotoUrl))
  for (const url of trip.wrappedPhotos || []) push(url, undefined, thumbUrlFor(trip, url))
  trip.expenses
    .filter((expense) => expense.status === "approved")
    .sort((a, b) => b.ts - a.ts)
    .forEach((expense) => {
      const caption = expense.title + " • " + peso(totalOf(expense))
      memoryPhotosOnExpense(expense).forEach((photo) => push(photo.url, caption, photo.thumbUrl))
    })
  return out
}

export function getTripCoverPhoto(trip: Trip): string | null {
  if (typeof trip.coverPhotoUrl === "string" && trip.coverPhotoUrl) return trip.coverPhotoUrl
  const expense = trip.expenses.find(
    (row) => row.status === "approved" && memoryPhotosOnExpense(row).length > 0
  )
  return expense ? memoryPhotosOnExpense(expense)[0]?.url || null : null
}

export function getTripCoverThumbUrl(trip: Trip): string | null {
  const full = getTripCoverPhoto(trip)
  if (!full) return null
  return thumbUrlFor(trip, full) ?? full
}

export function expenseThumbUrl(expense: Expense) {
  const thumb = thumbnailOf(expense)
  if (!thumb) return undefined
  return thumb.thumbUrl || thumb.url
}

export function tripCoverUrl(trip: Trip) {
  return getTripCoverPhoto(trip) ?? ""
}
