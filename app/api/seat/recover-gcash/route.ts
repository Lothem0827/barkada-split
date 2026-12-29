import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

import { matchesGcashLast4 } from "@/lib/claim"
import type { Trip } from "@/lib/types"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Body = {
  tripId?: unknown
  memberId?: unknown
  pin?: unknown
}

type LakadsRow = {
  payload?: unknown
  updated_at?: unknown
}

type SeatLockRow = {
  claimed_by_uid?: string | null
  pin_attempts?: number | null
  pin_locked_until?: string | null
  updated_at?: string | null
}

function jsonError(reason: string, status: number) {
  return NextResponse.json({ ok: false, reason }, { status })
}

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || ""
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
  if (!supabaseUrl || !serviceKey || !publishableKey) return jsonError("not-configured", 503)

  const header = request.headers.get("authorization") || ""
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : ""
  if (!token) return jsonError("auth", 401)

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return jsonError("bad-json", 400)
  }
  const tripId = typeof body.tripId === "string" ? body.tripId : ""
  const memberId = typeof body.memberId === "string" ? body.memberId : ""
  const pin = typeof body.pin === "string" ? body.pin.trim() : ""
  if (!tripId || !memberId || !/^\d{4}$/.test(pin)) return jsonError("bad-request", 400)

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: userData, error: userError } = await admin.auth.getUser(token)
  const uid = userData?.user?.id || ""
  if (userError || !uid) return jsonError("auth", 401)

  const { data: rowData, error: rowError } = await admin
    .from("lakads")
    .select("payload, updated_at")
    .eq("id", tripId)
    .maybeSingle()
  if (rowError) {
    console.error("recover-gcash: read failed", rowError.message)
    return jsonError("query-failed", 500)
  }
  const row = rowData as LakadsRow | null
  if (!row || !row.payload || typeof row.payload !== "object") return jsonError("missing", 404)

  const payload = row.payload as Trip
  if (!Array.isArray(payload.members)) return jsonError("missing", 404)
  const member = payload.members.find((item) => item.id === memberId)
  if (!member || member.leftAt) return jsonError("missing-seat", 404)
  if (!matchesGcashLast4(member.gcash || "", pin)) return jsonError("locked", 403)

  const now = new Date().toISOString()
  const nextPayload: Trip = {
    ...payload,
    members: payload.members.map((item) =>
      item.id === memberId ? { ...item, claimedByUid: uid } : item
    ),
  }

  const { data: oldLockData, error: lockReadError } = await admin
    .from("seat_locks")
    .select("claimed_by_uid, pin_attempts, pin_locked_until, updated_at")
    .eq("trip_id", tripId)
    .eq("member_id", memberId)
    .maybeSingle()
  if (lockReadError) {
    console.error("recover-gcash: seat lock read failed", lockReadError.message)
    return jsonError("query-failed", 500)
  }
  const oldLock = oldLockData as SeatLockRow | null

  const lockError = oldLock
    ? (
        await admin
          .from("seat_locks")
          .update({ claimed_by_uid: uid, pin_attempts: 0, pin_locked_until: null, updated_at: now })
          .eq("trip_id", tripId)
          .eq("member_id", memberId)
      ).error
    : (
        await admin.from("seat_locks").insert({
          trip_id: tripId,
          member_id: memberId,
          claimed_by_uid: uid,
          pin_attempts: 0,
          pin_locked_until: null,
          updated_at: now,
        })
      ).error
  if (lockError) {
    console.error("recover-gcash: seat lock write failed", lockError.message)
    return jsonError("write-failed", 500)
  }

  async function rollbackLock() {
    if (oldLock) {
      await admin
        .from("seat_locks")
        .update({
          claimed_by_uid: oldLock.claimed_by_uid ?? null,
          pin_attempts: oldLock.pin_attempts ?? 0,
          pin_locked_until: oldLock.pin_locked_until ?? null,
          updated_at: oldLock.updated_at || now,
        })
        .eq("trip_id", tripId)
        .eq("member_id", memberId)
    } else {
      await admin.from("seat_locks").delete().eq("trip_id", tripId).eq("member_id", memberId)
    }
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  let updateQuery = userClient
    .from("lakads")
    .update({ payload: nextPayload, updated_at: now })
    .eq("id", tripId)
  if (typeof row.updated_at === "string") updateQuery = updateQuery.eq("updated_at", row.updated_at)
  const { data: updated, error: updateError } = await updateQuery.select("payload")

  if (updateError || !Array.isArray(updated) || !updated.length) {
    await rollbackLock()
    if (updateError) console.error("recover-gcash: payload update failed", updateError.message)
    return jsonError(updateError ? "write-failed" : "stale", updateError ? 500 : 409)
  }

  const saved = (updated[0] as { payload?: unknown }).payload
  return NextResponse.json({ ok: true, trip: saved ?? nextPayload })
}
