package day.tallyto.app.domain

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun synthesizeActivityLog(trip: Trip): List<ActivityLogItem> {
    val rows = mutableListOf<ActivityLogItem>()
    trip.expenses.forEach { rows += expenseAddedActivity(it, memberName(trip, it.addedBy), it.addedBy) }
    trip.payments.forEach { payment ->
        rows += if (payment.status == "confirmed") paymentConfirmedActivity(trip, payment, payment.to)
        else paymentSentActivity(trip, payment)
    }
    emergencyLogOf(trip).forEach { rows += emergencyActivity(it) }
    return rows
}

fun tripActivityLog(trip: Trip) = mergeActivityLog(synthesizeActivityLog(trip), activityLogOf(trip))

fun activityAgo(ts: Long, now: Long): String {
    val delta = maxOf(0, now - ts)
    val mins = (delta / 60_000).toInt()
    if (mins < 1) return "Just now"
    if (mins < 60) return "${mins}m ago"
    val hours = mins / 60
    if (hours < 24) return "${hours}h ago"
    return "${hours / 24}d ago"
}

fun expenseAddedActivity(expense: Expense, actorName: String, actorId: String) = ActivityLogItem(
    id = "al-e-" + expense.id,
    category = "gastos",
    icon = "🧾",
    actorId = actorId,
    actorName = actorName,
    message = actorName + " added '" + expense.title + "' (" + peso(totalOf(expense)) + ")" +
        if (expense.status == "pending") " — Pending approval" else "",
    amount = totalOf(expense),
    ts = expense.ts,
)

fun expenseApprovedActivity(expense: Expense, actorName: String, actorId: String, ts: Long) = ActivityLogItem(
    id = "al-eok-" + expense.id,
    category = "gastos",
    icon = "✓",
    actorId = actorId,
    actorName = actorName,
    message = "👑 $actorName approved '${expense.title}'",
    amount = totalOf(expense),
    ts = ts,
)

fun expenseRejectedActivity(expense: Expense, actorName: String, actorId: String, reason: String, ts: Long) = ActivityLogItem(
    id = "al-eno-" + expense.id,
    category = "gastos",
    icon = "↩️",
    actorId = actorId,
    actorName = actorName,
    message = "👑 $actorName returned '${expense.title}' for revision ($reason)",
    amount = totalOf(expense),
    ts = ts,
)

fun expenseEditedActivity(expense: Expense, actorName: String, actorId: String, oldAmount: Long, newAmount: Long, ts: Long) = ActivityLogItem(
    id = "al-eed-" + expense.id + "-" + ts,
    category = "gastos",
    icon = "✏️",
    actorId = actorId,
    actorName = actorName,
    message = "$actorName edited '${expense.title}' (${peso(oldAmount)} → ${peso(newAmount)})",
    amount = newAmount,
    ts = ts,
)

fun expenseDeletedActivity(expense: Expense, actorName: String, actorId: String, ts: Long) = ActivityLogItem(
    id = "al-edel-" + expense.id,
    category = "gastos",
    icon = "🗑️",
    actorId = actorId,
    actorName = actorName,
    message = "$actorName deleted '${expense.title}' (${peso(totalOf(expense))})",
    amount = totalOf(expense),
    ts = ts,
)

fun paymentSentActivity(trip: Trip, payment: Payment): ActivityLogItem {
    val from = memberName(trip, payment.from)
    val to = memberName(trip, payment.to)
    return ActivityLogItem("al-p-" + payment.id, "bayad", "🙋‍♂️", payment.from, from, "$from marked ${peso(payment.amount)} as paid to $to", payment.amount, payment.ts)
}

fun paymentConfirmedActivity(trip: Trip, payment: Payment, actorId: String): ActivityLogItem {
    val actor = memberName(trip, actorId)
    return ActivityLogItem(
        "al-pok-" + payment.id, "bayad", "✅", actorId, actor,
        "$actor confirmed ${peso(payment.amount)} from ${memberName(trip, payment.from)} to ${memberName(trip, payment.to)}",
        payment.amount, payment.ts,
    )
}

fun seenZonedActivity(trip: Trip, nudge: Nudge): ActivityLogItem {
    val debtor = memberName(trip, nudge.to)
    val creditor = memberName(trip, nudge.from)
    return ActivityLogItem("al-sz-" + nudge.id, "bayad", "👀", nudge.to, debtor, "$debtor seen-zoned $creditor's reminder for ${peso(nudge.amount)}", nudge.amount, nudge.ts)
}

fun membersAddedActivity(actorName: String, actorId: String, names: List<String>, memberId: String, ts: Long) =
    ActivityLogItem("al-madd-$memberId", "admin", "➕", actorId, actorName, "$actorName added ${names.joinToString(", ")} to the group", ts = ts)

fun memberRemovedActivity(actorName: String, actorId: String, name: String, memberId: String, ts: Long) =
    ActivityLogItem("al-mrm-$memberId", "admin", "🗑️", actorId, actorName, "$actorName removed $name from the roster", ts = ts)

fun memberRenamedActivity(actorName: String, actorId: String, oldName: String, newName: String, memberId: String, ts: Long) =
    ActivityLogItem("al-mren-$memberId-$ts", "admin", "✏️", actorId, actorName, "$actorName renamed $oldName to $newName", ts = ts)

fun seatClaimedActivity(trip: Trip, memberId: String, ts: Long): ActivityLogItem {
    val member = memberOf(trip, memberId)
    return ActivityLogItem("al-join-$memberId", "admin", "👋", memberId, member.name, "${member.name} joined the trip and claimed their seat", ts = ts)
}

fun logSeatClaimed(trip: Trip, memberId: String, ts: Long) = logActivity(trip, seatClaimedActivity(trip, memberId, ts))

fun openModeActivity(actorName: String, actorId: String, open: Boolean, ts: Long) = ActivityLogItem(
    "al-open-$ts", "admin", if (open) "🔓" else "🔒", actorId, actorName,
    if (open) "$actorName switched the trip to Open Mode (Auto-Approve)" else "$actorName switched the trip to Treasurer Approval Mode",
    ts = ts,
)

fun roundToActivity(actorName: String, actorId: String, roundTo: Int, ts: Long) = ActivityLogItem(
    "al-rnd-$ts", "admin", "🔢", actorId, actorName,
    "$actorName set rounding to ${if (roundTo == 0) "₱0.01" else peso(roundTo.toLong())}",
    ts = ts,
)

fun emergencyActivity(entry: EmergencyLogEntry): ActivityLogItem {
    if (entry.action == "crown_passed") {
        val incoming = entry.details.replace(Regex("^Passed crown to "), "")
        return ActivityLogItem("al-em-" + entry.id, "admin", "👑", entry.actorMemberId, entry.actorName, "${entry.actorName} passed the Treasurer crown to $incoming", ts = entry.ts)
    }
    if (entry.action == "treasurer_takeover") {
        val dash = entry.details.indexOf("— ")
        val reason = if (dash >= 0) entry.details.substring(dash + 2) else entry.details
        return ActivityLogItem("al-em-" + entry.id, "admin", "🚨", entry.actorMemberId, entry.actorName, "${entry.actorName} claimed Emergency Treasurer Takeover ($reason)", ts = entry.ts)
    }
    val target = entry.details.replace(Regex("^Reset device lock for "), "")
    return ActivityLogItem("al-em-" + entry.id, "admin", "🔓", entry.actorMemberId, entry.actorName, "${entry.actorName} reset $target's seat lock", ts = entry.ts)
}

fun activityResiboWhen(ts: Long, now: Long): String {
    val stamp = Date(ts)
    val time = SimpleDateFormat("h:mm a", Locale.US).format(stamp)
    return if (SimpleDateFormat("yyyyMMdd", Locale.US).format(Date(now)) == SimpleDateFormat("yyyyMMdd", Locale.US).format(stamp)) "Today at $time"
    else SimpleDateFormat("MMM d", Locale.US).format(stamp) + " at " + time
}

fun wrappedShareText(trip: Trip, now: Long): String {
    val stats = wrappedStats(trip, now)
    fun nameOf(id: String) = memberName(trip, id)
    return listOf(
        "🧾 TRIP WRAPPED — ${trip.name}",
        "Total ${peso(stats.total)} · ${activeMembers(trip).size} pax · ${stats.days} days",
        "🏦 The Financier: ${stats.financier?.let { nameOf(it.id) } ?: "—"}",
        "🎁 Treat magnet: ${stats.libreMagnet?.let { nameOf(it.id) } ?: "—"}",
        "⚡ Fastest Hands: ${stats.fastest?.let { nameOf(it.id) } ?: "—"}",
        "👻 Sulk legend: ${stats.tampo?.let { nameOf(it.id) } ?: "—"}",
        "🐾 TALLY: ${getWrappedVerdict(trip, now, wrappedRoastSeed(trip.id))}",
        inviteUrl(trip.joinCode),
    ).joinToString("\n")
}
