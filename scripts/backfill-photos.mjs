#!/usr/bin/env node
/**
 * One-time backfill: move inline base64 trip photos into Supabase Storage and
 * generate thumbnails for legacy Storage photos.
 *
 * Required env:
 *   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Image resizing needs sharp, install it only in a maintenance environment:
 *   npm install --no-save sharp
 *
 * Usage:
 *   node scripts/backfill-photos.mjs --dry-run
 *   node scripts/backfill-photos.mjs
 */
import { randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"

const BUCKET = "trip-photos"
const PAGE = 100
const EXPENSE_THUMB_MAX = 400
const WRAPPED_THUMB_MAX = 640
const THUMB_QUALITY = 65
const dryRun = process.argv.includes("--dry-run")

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.")
  process.exit(1)
}

let sharp
try {
  sharp = (await import("sharp")).default
} catch {
  console.error("sharp is required for resizing. Run: npm install --no-save sharp")
  process.exit(1)
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })

function parseDataUrl(value) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(value)
  if (!match) return null
  return { contentType: match[1], buffer: Buffer.from(match[2], "base64") }
}

const IMAGE_TYPES = { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg", "image/jpg": "jpg" }

async function uploadBuffer(buffer, contentType, tripId, suffix = "") {
  const ext = IMAGE_TYPES[contentType] || "jpg"
  const safeTrip = String(tripId).replace(/[^a-zA-Z0-9_-]/g, "") || "trip"
  const path = `${safeTrip}/${randomUUID()}${suffix}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

async function makeThumb(buffer, maxDim) {
  return sharp(buffer)
    .rotate()
    .resize({ width: maxDim, height: maxDim, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: THUMB_QUALITY })
    .toBuffer()
}

async function migrateAsset(fullUrl, tripId, thumbMax, cache) {
  const key = `${fullUrl}#${thumbMax}`
  if (cache.has(key)) return cache.get(key)
  let result = null
  if (fullUrl.startsWith("data:image/")) {
    const parsed = parseDataUrl(fullUrl)
    if (parsed) {
      if (dryRun) {
        result = { url: fullUrl, thumbUrl: "dry-run-thumb" }
      } else {
        const thumbBuffer = await makeThumb(parsed.buffer, thumbMax)
        const full = await uploadBuffer(parsed.buffer, parsed.contentType, tripId)
        const thumb = await uploadBuffer(thumbBuffer, "image/jpeg", tripId, "_thumb")
        result = { url: full, thumbUrl: thumb }
      }
    }
  } else if (fullUrl.startsWith("https://") && fullUrl.includes(`/object/public/${BUCKET}/`)) {
    try {
      if (dryRun) {
        result = { url: fullUrl, thumbUrl: "dry-run-thumb" }
      } else {
        const response = await fetch(fullUrl)
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer())
          const thumbBuffer = await makeThumb(buffer, thumbMax)
          const thumb = await uploadBuffer(thumbBuffer, "image/jpeg", tripId, "_thumb")
          result = { url: fullUrl, thumbUrl: thumb }
        }
      }
    } catch (error) {
      console.warn("thumb fetch failed", fullUrl, error.message)
    }
  }
  cache.set(key, result)
  return result
}

async function processTrip(trip) {
  const payload = structuredClone(trip.payload)
  const cache = new Map()
  let changed = false
  const thumbs = { ...(payload.photoThumbs || {}) }

  const remember = (url, thumbUrl) => {
    if (!url || !thumbUrl) return
    if (thumbs[url] !== thumbUrl) {
      thumbs[url] = thumbUrl
      changed = true
    }
  }

  for (const expense of payload.expenses || []) {
    const photos = Array.isArray(expense.photos) ? expense.photos : null
    if (photos?.length) {
      for (let index = 0; index < photos.length; index++) {
        const photo = photos[index]
        if (!photo?.url) continue
        if (photo.thumbUrl) {
          remember(photo.url, photo.thumbUrl)
          continue
        }
        const migrated = await migrateAsset(photo.url, trip.id, EXPENSE_THUMB_MAX, cache)
        if (!migrated) continue
        photos[index] = {
          ...photo,
          url: migrated.url,
          ...(migrated.thumbUrl ? { thumbUrl: migrated.thumbUrl } : {}),
        }
        remember(migrated.url, migrated.thumbUrl)
        changed = true
      }
    }
    if (typeof expense.photoUrl === "string" && !expense.photoUrl.startsWith("https://")) {
      const migrated = await migrateAsset(expense.photoUrl, trip.id, EXPENSE_THUMB_MAX, cache)
      if (migrated) {
        expense.photoUrl = migrated.url
        if (!photos?.length) {
          const type = expense.photoType === "receipt" ? "receipt" : "memory"
          expense.photos = [
            {
              id: "legacy",
              url: migrated.url,
              ...(migrated.thumbUrl ? { thumbUrl: migrated.thumbUrl } : {}),
              type,
            },
          ]
          expense.photoThumbId = "legacy"
        }
        remember(migrated.url, migrated.thumbUrl)
        changed = true
      }
    }
    if (Array.isArray(expense.photos) && expense.photos.length) {
      const selected = expense.photos.find((photo) => photo.id === expense.photoThumbId) || expense.photos[0]
      if (selected) {
        if (expense.photoUrl !== selected.url) {
          expense.photoUrl = selected.url
          changed = true
        }
        expense.photoType = selected.type
        expense.photoThumbId = selected.id
      }
    }
  }

  if (typeof payload.coverPhotoUrl === "string") {
    const migrated = await migrateAsset(payload.coverPhotoUrl, trip.id, WRAPPED_THUMB_MAX, cache)
    if (migrated) {
      if (migrated.url !== payload.coverPhotoUrl) {
        payload.coverPhotoUrl = migrated.url
        changed = true
      }
      remember(migrated.url, migrated.thumbUrl)
    }
  }
  if (Array.isArray(payload.wrappedPhotos)) {
    for (let index = 0; index < payload.wrappedPhotos.length; index++) {
      const full = payload.wrappedPhotos[index]
      if (typeof full !== "string") continue
      if (thumbs[full]) continue
      const migrated = await migrateAsset(full, trip.id, WRAPPED_THUMB_MAX, cache)
      if (migrated) {
        if (migrated.url !== full) {
          payload.wrappedPhotos[index] = migrated.url
          changed = true
        }
        remember(migrated.url, migrated.thumbUrl)
      }
    }
  }
  if (changed && Object.keys(thumbs).length) payload.photoThumbs = thumbs
  return { payload, changed }
}

let scanned = 0
let updated = 0
let photosChanged = 0
let conflicts = 0

for (let page = 0; ; page++) {
  const from = page * PAGE
  const { data, error } = await supabase
    .from("lakads")
    .select("id, payload, updated_at")
    .order("id")
    .range(from, from + PAGE - 1)
  if (error) {
    console.error("Read failed:", error.message)
    process.exit(1)
  }
  if (!data?.length) break
  for (const row of data) {
    scanned += 1
    try {
      const before = JSON.stringify(row.payload)
      const { payload, changed } = await processTrip(row)
      if (!changed) continue
      photosChanged += 1
      if (dryRun) {
        console.log(`would update ${row.id}`)
        continue
      }
      const { data: written, error: updateError } = await supabase
        .from("lakads")
        .update({ payload, updated_at: new Date().toISOString() })
        .eq("id", row.id)
        .eq("updated_at", row.updated_at)
        .select("id")
      if (updateError) {
        console.error(`Update failed for ${row.id}:`, updateError.message)
        continue
      }
      if (!written?.length) {
        conflicts += 1
        console.warn(`Skipped ${row.id}: changed concurrently (safe to rerun)`)
        continue
      }
      updated += 1
      if (before !== JSON.stringify(payload)) console.log(`updated ${row.id}`)
    } catch (error) {
      console.error(`Failed ${row.id}:`, error.message)
    }
  }
  if (data.length < PAGE) break
}

console.log(
  `\n${dryRun ? "[dry-run] " : ""}Scanned ${scanned} trips, ${dryRun ? "would update" : "updated"} ${photosChanged}${dryRun ? "" : ` (written ${updated})`}${conflicts ? `, ${conflicts} concurrent changes skipped` : ""}.`
)
