import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { sendNotification, setVapidDetails } from "web-push"

import {
  buildTripPushEvents,
  normalizePushPrefs,
  type PushEvent,
} from "@/lib/push-notify"
import type { Trip } from "@/lib/types"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RowLike = { payload?: unknown }
type WebhookBody = {
  type?: string
  table?: string
  record?: unknown
  old_record?: unknown
}

type SubscriptionRow = {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  prefs: unknown
}

function tripOf(value: unknown): Trip | null {
  if (!value || typeof value !== "object") return null
  const row = value as RowLike
  const candidate =
    row.payload && typeof row.payload === "object" ? row.payload : (value as Record<string, unknown>)
  if (!candidate || typeof candidate !== "object") return null
  const trip = candidate as Trip
  if (typeof trip.id !== "string" || !Array.isArray(trip.members)) return null
  return trip
}

function unauthorized() {
  return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 })
}

export async function POST(request: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET || ""
  const provided = request.headers.get("x-webhook-secret") || ""
  if (!secret || provided !== secret) return unauthorized()

  let body: WebhookBody
  try {
    body = (await request.json()) as WebhookBody
  } catch {
    return NextResponse.json({ ok: false, error: "bad-json" }, { status: 400 })
  }

  const prev = tripOf(body.old_record)
  const next = tripOf(body.record)
  if (!prev || !next) {
    // Inserts or deletes have no before/after diff to notify about.
    return NextResponse.json({ ok: true, events: 0, sent: 0, skipped: "no-diff" })
  }

  const events = buildTripPushEvents(prev, next)
  if (!events.length) {
    return NextResponse.json({ ok: true, events: 0, sent: 0 })
  }

  // Resolve member ids -> claimed auth uids, dropping the actor and unclaimed seats.
  const members = new Map(next.members.map((member) => [member.id, member]))
  const eventsByUid = new Map<string, PushEvent[]>()
  for (const event of events) {
    const actorUid = event.actorId ? members.get(event.actorId)?.claimedByUid || "" : ""
    for (const memberId of event.recipients) {
      const member = members.get(memberId)
      const uid = member?.claimedByUid || ""
      if (!uid || member?.leftAt) continue
      if (actorUid && uid === actorUid) continue
      const list = eventsByUid.get(uid) || []
      list.push(event)
      eventsByUid.set(uid, list)
    }
  }
  const uids = Array.from(eventsByUid.keys())
  if (!uids.length) {
    return NextResponse.json({ ok: true, events: events.length, sent: 0 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || ""
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  const vapidPublic =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || ""
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY || ""
  const vapidSubject = process.env.VAPID_SUBJECT || "mailto:hello@tallyto.day"
  if (!supabaseUrl || !serviceKey || !vapidPublic || !vapidPrivate) {
    console.error("push notify: missing env", {
      supabaseUrl: !!supabaseUrl,
      serviceKey: !!serviceKey,
      vapidPublic: !!vapidPublic,
      vapidPrivate: !!vapidPrivate,
    })
    return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 })
  }

  setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, prefs")
    .in("user_id", uids)
  if (error) {
    console.error("push notify: subscriptions query failed", error.message)
    return NextResponse.json({ ok: false, error: "query-failed" }, { status: 500 })
  }

  let sent = 0
  const staleIds: string[] = []
  await Promise.all(
    ((subscriptions || []) as SubscriptionRow[]).flatMap((sub) => {
      const prefs = normalizePushPrefs(sub.prefs)
      const wanted = (eventsByUid.get(sub.user_id) || []).filter(
        (event) => prefs[event.category]
      )
      return wanted.map(async (event) => {
        const payload = JSON.stringify({
          title: event.title,
          body: event.body,
          url: event.url,
          tag: event.tag,
        })
        try {
          await sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 3600, timeout: 10000 }
          )
          sent += 1
        } catch (err) {
          const statusCode = (err as { statusCode?: number } | null)?.statusCode
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id)
            return
          }
          console.error("push notify: send failed", statusCode || err)
        }
      })
    })
  )

  if (staleIds.length) {
    await supabase.from("push_subscriptions").delete().in("id", staleIds)
  }

  return NextResponse.json({
    ok: true,
    events: events.length,
    sent,
    stale: staleIds.length,
  })
}
