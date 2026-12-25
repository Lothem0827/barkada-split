package day.tallyto.app.domain

data class HomeIds(val authUid: String, val profileName: String, val asId: String = "")

data class AttentionItem(
    val kind: String,
    val tripId: String,
    val tripName: String,
    val tab: String,
    val fromId: String? = null,
    val amount: Long? = null,
    val count: Int? = null,
)

fun homeSeat(trip: Trip, ids: HomeIds): Member? {
    val roster = activeMembers(trip)
    if (ids.authUid.isNotEmpty()) {
        roster.find { it.claimedByUid == ids.authUid }?.let { return it }
    }
    val nick = nameKey(ids.profileName)
    if (nick.isNotEmpty()) roster.find { nameKey(it.name) == nick }?.let { return it }
    if (ids.asId.isNotEmpty()) return roster.find { it.id == ids.asId }
    return null
}

fun pendingCountOf(trip: Trip) = trip.expenses.count {
    it.status == "pending" || it.status == "rejected" || it.pendingEdit != null
}

fun pendingQueueCount(trip: Trip, viewerId: String): Int {
    val pending = trip.expenses.count { it.status == "pending" }
    if (viewerId != trip.treasurer) return pending
    return pending + trip.expenses.count { it.status == "approved" && it.pendingEdit != null }
}

fun isSettledTrip(trip: Trip) = trip.expenses.isNotEmpty() && transfers(trip).isEmpty() && pendingCountOf(trip) == 0

fun tripStamp(trip: Trip): Long {
    val stamps = trip.expenses.map { it.ts } + trip.payments.map { it.ts } + (trip.activityLog ?: emptyList()).map { it.ts }
    return stamps.maxOrNull() ?: 0
}

fun latestTrips(lakads: List<Trip>) = lakads.sortedByDescending { tripStamp(it) }

fun homeTotals(lakads: List<Trip>, ids: HomeIds): Pair<Long, Long> {
    var owed = 0L
    var owe = 0L
    lakads.forEach { trip ->
        val seat = homeSeat(trip, ids) ?: return@forEach
        val net = balances(trip)[seat.id] ?: 0
        if (net > 0) owed += net else if (net < 0) owe += -net
    }
    return owed to owe
}

fun homeAttention(lakads: List<Trip>, ids: HomeIds): List<AttentionItem> {
    val items = mutableListOf<AttentionItem>()
    lakads.forEach { trip ->
        val seat = homeSeat(trip, ids) ?: return@forEach
        newestUnreadNudge(trip.nudges, seat.id)?.let { nudge ->
            items += AttentionItem("nudge", trip.id, trip.name, "hatian", nudge.from, nudge.amount)
        }
        trip.payments.filter { it.status == "sent" && it.to == seat.id }.forEach { payment ->
            items += AttentionItem("confirm", trip.id, trip.name, "hatian", payment.from, payment.amount)
        }
        if (seat.id == trip.treasurer) {
            val count = pendingQueueCount(trip, seat.id)
            if (count > 0) items += AttentionItem("review", trip.id, trip.name, "gastos", count = count)
        }
    }
    return items
}

data class TripCardModel(
    val title: String,
    val joinCode: String,
    val settledPercent: Int,
    val balanceLabel: String,
    val balanceCents: Long,
    val totalCents: Long,
)

fun tripCardModel(trip: Trip, ids: HomeIds): TripCardModel {
    val seat = homeSeat(trip, ids)
    val myNet = if (seat != null) balances(trip)[seat.id] ?: 0 else 0
    val members = activeMembers(trip)
    val nets = balances(trip)
    val settledMembers = members.count { (nets[it.id] ?: 0) == 0L }
    val settledPercent = if (members.isEmpty()) 0 else Math.round(settledMembers * 100.0 / members.size).toInt()
    return TripCardModel(
        title = trip.name,
        joinCode = trip.joinCode,
        settledPercent = settledPercent,
        balanceLabel = when {
            myNet > 0 -> "You're owed"
            myNet < 0 -> "You owed"
            else -> "Settled"
        },
        balanceCents = myNet,
        totalCents = wrappedStats(trip).total,
    )
}
