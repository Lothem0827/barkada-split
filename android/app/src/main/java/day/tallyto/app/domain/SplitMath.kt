package day.tallyto.app.domain

import java.math.BigInteger

fun discountTotal(expense: Expense) =
    (expense.discounts ?: emptyList()).sumOf { if (it.amount > 0) it.amount else 0 }

fun netAmount(expense: Expense) = maxOf(0, expense.amount - discountTotal(expense))

fun totalOf(expense: Expense): Long {
    val base = netAmount(expense)
    return base + if (expense.sc) Math.round(base / 10.0) else 0
}

fun payersOf(expense: Expense): List<PayerPart> {
    if (!expense.payers.isNullOrEmpty()) return expense.payers
    return listOf(PayerPart(expense.payer, totalOf(expense)))
}

fun treatedIds(expense: Expense): List<String> {
    if (expense.splitVersion == 2) return (expense.treats ?: emptyList()).map { it.id }
    return if (expense.method == "libre") expense.ex else emptyList()
}

private fun fixedSplit(expense: Expense) = expense.splitVersion == 2

private fun presentIds(trip: Trip, at: Long?): List<String> {
    val created = at ?: 0
    val present = trip.members.filter { member ->
        if (member.joinedAt != null && member.joinedAt > created) return@filter false
        if (member.leftAt != null && member.leftAt <= created) return@filter false
        true
    }.map { it.id }
    return present.ifEmpty { trip.members.map { it.id } }
}

fun participantIds(trip: Trip, expense: Expense): List<String> {
    val known = trip.members.map { it.id }.toSet()
    if (fixedSplit(expense) && !expense.participants.isNullOrEmpty()) {
        return expense.participants.filter { it in known }
    }
    return presentIds(trip, expense.at)
}

fun distribute(total: Long, weights: Map<String, Long>): Map<String, Long> {
    val ids = weights.keys.toList()
    val out = linkedMapOf<String, Long>()
    ids.forEach { out[it] = 0 }
    val weightSum = ids.fold(BigInteger.ZERO) { sum, id -> sum + BigInteger.valueOf(weights[id] ?: 0) }
    if (weightSum == BigInteger.ZERO) return out
    val t = BigInteger.valueOf(total)
    var used = BigInteger.ZERO
    data class Rem(val rem: BigInteger, val index: Int, val id: String)
    val remainder = mutableListOf<Rem>()
    ids.forEachIndexed { index, id ->
        val product = t * BigInteger.valueOf(weights[id] ?: 0)
        val share = product / weightSum
        out[id] = share.toLong()
        used += share
        remainder += Rem(product % weightSum, index, id)
    }
    remainder.sortWith { a, b ->
        when {
            a.rem == b.rem -> a.index - b.index
            a.rem > b.rem -> -1
            else -> 1
        }
    }
    val leftover = (t - used).toInt()
    for (i in 0 until leftover) {
        val id = remainder[i].id
        out[id] = (out[id] ?: 0) + 1
    }
    return out
}

fun weightsOf(trip: Trip, expense: Expense): Map<String, Long> {
    val ids = participantIds(trip, expense)
    val weights = linkedMapOf<String, Long>()
    if (expense.method == "item") {
        expense.items.forEach { item ->
            var eaters = item.eaters.filter { it in ids }
            if (eaters.isEmpty() && !fixedSplit(expense)) eaters = ids
            val even = eaters.associateWith { 1L }
            val shares = distribute(item.price, even)
            shares.forEach { (id, share) -> weights[id] = (weights[id] ?: 0) + share }
        }
    } else if (expense.method == "custom" && fixedSplit(expense)) {
        ids.forEach { id ->
            val value = expense.custom?.get(id) ?: 0
            if (value > 0) weights[id] = value
        }
    } else {
        val excluded =
            if (!fixedSplit(expense) && (expense.method == "exclude" || expense.method == "libre")) expense.ex
            else emptyList()
        ids.forEach { id -> if (id !in excluded) weights[id] = 1 }
    }
    val ordered = linkedMapOf<String, Long>()
    var sum = 0L
    ids.forEach { id ->
        val w = weights[id] ?: 0
        if (w != 0L) {
            ordered[id] = w
            sum += w
        }
    }
    if (sum == 0L && !fixedSplit(expense)) {
        ids.forEach { ordered[it] = 1 }
    }
    return ordered
}

private fun applyDiscounts(trip: Trip, expense: Expense, shares: Map<String, Long>): Map<String, Long> {
    val next = shares.toMutableMap()
    (expense.discounts ?: emptyList()).forEach { row ->
        if (row.id !in next || row.amount <= 0) return@forEach
        next[row.id] = maxOf(0, (next[row.id] ?: 0) - row.amount)
    }
    val subtotal = next.values.sum()
    if (!expense.sc) return next
    val total = subtotal + Math.round(subtotal / 10.0)
    val weights = linkedMapOf<String, Long>()
    participantIds(trip, expense).forEach { id ->
        val share = next[id] ?: 0
        if (share != 0L) weights[id] = share
    }
    return distribute(total, weights)
}

private fun sponsorIds(expense: Expense, treat: TreatGift, participants: List<String>): List<String> {
    if (!treat.sponsors.isNullOrEmpty()) {
        return treat.sponsors.filter { it in participants && it != treat.id }
    }
    val treated = treatedIds(expense).toSet()
    return participants.filter { it != treat.id && it !in treated }
}

private fun applyTreats(trip: Trip, expense: Expense, shares: Map<String, Long>): Map<String, Long> {
    if (!fixedSplit(expense) || expense.treats.isNullOrEmpty()) return shares
    val next = shares.toMutableMap()
    val participants = participantIds(trip, expense)
    expense.treats.forEach { treat ->
        val have = next[treat.id] ?: 0
        val cover = if (treat.amount == null) have else minOf(have, maxOf(0, treat.amount))
        if (cover <= 0) return@forEach
        val sponsors = sponsorIds(expense, treat, participants)
        if (sponsors.isEmpty()) return@forEach
        val parts = distribute(cover, sponsors.associateWith { 1L })
        next[treat.id] = have - cover
        sponsors.forEach { id -> next[id] = (next[id] ?: 0) + (parts[id] ?: 0) }
    }
    return next
}

fun sharesOf(trip: Trip, expense: Expense): Map<String, Long> {
    if (!fixedSplit(expense)) return distribute(totalOf(expense), weightsOf(trip, expense))
    val weights = weightsOf(trip, expense)
    val shares = if (!expense.discounts.isNullOrEmpty()) {
        applyDiscounts(trip, expense, distribute(expense.amount, weights))
    } else {
        distribute(totalOf(expense), weights)
    }
    return applyTreats(trip, expense, shares)
}

fun balances(trip: Trip): Map<String, Long> {
    val totals = trip.members.associate { it.id to 0L }.toMutableMap()
    trip.expenses.forEach { expense ->
        if (expense.status != "approved") return@forEach
        val fronted = payersOf(expense)
        if (fronted.none { it.id in totals }) return@forEach
        fronted.forEach { row -> if (row.id in totals) totals[row.id] = (totals[row.id] ?: 0) + row.amount }
        sharesOf(trip, expense).forEach { (id, share) ->
            totals[id] = (totals[id] ?: 0) - share
        }
    }
    trip.payments.forEach { payment ->
        if (payment.status != "confirmed" || payment.from !in totals || payment.to !in totals) return@forEach
        totals[payment.from] = (totals[payment.from] ?: 0) + payment.amount
        totals[payment.to] = (totals[payment.to] ?: 0) - payment.amount
    }
    return totals
}

private fun roundPay(amount: Long, roundTo: Int): Long {
    if (roundTo == 0) return amount
    if (amount < roundTo / 2.0) return amount
    return Math.round(amount / roundTo.toDouble()) * roundTo
}

fun transfers(trip: Trip): List<Transfer> {
    val totals = balances(trip)
    val debt = mutableListOf<Pair<String, Long>>()
    val credit = mutableListOf<Pair<String, Long>>()
    trip.members.forEach { member ->
        val value = totals[member.id] ?: 0
        if (value < 0) debt += member.id to -value
        else if (value > 0) credit += member.id to value
    }
    debt.sortByDescending { it.second }
    credit.sortByDescending { it.second }
    val debtLeft = debt.map { it.second }.toMutableList()
    val creditLeft = credit.map { it.second }.toMutableList()
    val out = mutableListOf<Transfer>()
    var i = 0
    var j = 0
    while (i < debt.size && j < credit.size) {
        val amount = minOf(debtLeft[i], creditLeft[j])
        val pay = roundPay(amount, trip.roundTo)
        out += Transfer(debt[i].first, credit[j].first, amount, pay, amount, pay - amount)
        debtLeft[i] -= amount
        creditLeft[j] -= amount
        if (debtLeft[i] == 0L) i += 1
        if (creditLeft[j] == 0L) j += 1
    }
    return out
}

fun daysOwed(trip: Trip, id: String, now: Long): Int {
    if ((balances(trip)[id] ?: 0) >= 0) return 0
    var oldest: Long? = null
    var lastPay = 0L
    trip.expenses.forEach { expense ->
        if (expense.status != "approved") return@forEach
        if ((sharesOf(trip, expense)[id] ?: 0) > 0 && (oldest == null || expense.ts < oldest!!)) {
            oldest = expense.ts
        }
    }
    if (oldest == null) return 0
    trip.payments.forEach { payment ->
        if (payment.status == "confirmed" && payment.from == id && payment.ts > lastPay) lastPay = payment.ts
    }
    return maxOf(0, ((now - maxOf(oldest!!, lastPay)) / DAY_MS).toInt())
}

fun lvl(days: Int) = when {
    days <= 1 -> 0
    days <= 3 -> 1
    days <= 6 -> 2
    days <= 13 -> 3
    else -> 4
}

data class TripDeleteStatus(
    val canDelete: Boolean,
    val isEmptyTrip: Boolean,
    val unsettledTransferCount: Int,
    val unsettledTotalAmount: Long,
    val pendingExpenseCount: Int,
    val unconfirmedPaymentCount: Int,
)

fun getTripDeleteStatus(trip: Trip): TripDeleteStatus {
    val isEmptyTrip = trip.expenses.isEmpty()
    val activeTransfers = transfers(trip)
    val pendingExpenseCount = trip.expenses.count { it.status == "pending" || it.pendingEdit != null }
    val unconfirmedPaymentCount = trip.payments.count { it.status == "sent" }
    val canDelete = isEmptyTrip || (activeTransfers.isEmpty() && pendingExpenseCount == 0 && unconfirmedPaymentCount == 0)
    return TripDeleteStatus(
        canDelete,
        isEmptyTrip,
        activeTransfers.size,
        activeTransfers.sumOf { it.amount },
        pendingExpenseCount,
        unconfirmedPaymentCount,
    )
}

fun canMemberLeaveTrip(trip: Trip, memberId: String): Boolean {
    if (trip.members.none { it.id == memberId }) return false
    val myNet = balances(trip)[memberId] ?: 0
    val hasPending = trip.expenses.any { expense ->
        (expense.payer == memberId || expense.addedBy == memberId || (expense.payers ?: emptyList()).any { it.id == memberId }) &&
            (expense.status == "pending" || expense.pendingEdit != null)
    } || trip.payments.any { (it.from == memberId || it.to == memberId) && it.status == "sent" }
    return myNet == 0L && !hasPending
}

fun memberCanRemove(trip: Trip, memberId: String): Boolean {
    if (memberId == trip.treasurer) return false
    val living = activeMembers(trip)
    if (living.size <= 1) return false
    if (living.none { it.id == memberId }) return false
    return canMemberLeaveTrip(trip, memberId)
}

data class StatPick(val id: String, val value: Double)

data class WrappedStats(
    val total: Long,
    val count: Int,
    val days: Int,
    val perDay: Long,
    val perHead: Long,
    val confirmed: Int,
    val financier: StatPick? = null,
    val libreMagnet: StatPick? = null,
    val fastest: StatPick? = null,
    val tampo: StatPick? = null,
    val tampoKind: String = "now",
    val seenZoner: StatPick? = null,
)

private fun topOf(values: Map<String, Double>, kind: String): StatPick? {
    var best: StatPick? = null
    values.forEach { (id, value) ->
        if (value == 0.0 && kind == "min") return@forEach
        if (best == null || (kind == "max" && value > best!!.value) || (kind == "min" && value < best!!.value)) {
            best = StatPick(id, value)
        }
    }
    return best
}

fun wrappedStats(trip: Trip, now: Long = System.currentTimeMillis()): WrappedStats {
    val approved = trip.expenses.filter { it.status == "approved" }
    val total = approved.sumOf { totalOf(it) }
    val stamps = approved.map { it.ts }
    val days = if (stamps.isEmpty()) 0 else ((stamps.max() - stamps.min()) / DAY_MS).toInt() + 1
    val living = activeMembers(trip).size
    val paid = mutableMapOf<String, Double>()
    approved.forEach { expense ->
        payersOf(expense).forEach { row ->
            if (trip.members.any { it.id == row.id }) paid[row.id] = (paid[row.id] ?: 0.0) + row.amount
        }
    }
    val libre = mutableMapOf<String, Double>()
    approved.forEach { expense ->
        treatedIds(expense).forEach { id ->
            if (trip.members.any { it.id == id }) libre[id] = (libre[id] ?: 0.0) + 1
        }
    }
    val confirmed = trip.payments.filter { it.status == "confirmed" && trip.members.any { m -> m.id == it.from } }
    val lates = mutableMapOf<String, MutableList<Int>>()
    confirmed.forEach { payment -> lates.getOrPut(payment.from) { mutableListOf() }.add(payment.daysLate) }
    val avg = lates.mapValues { it.value.average() }
    val owe = mutableMapOf<String, Double>()
    trip.members.forEach { member ->
        val daysLate = daysOwed(trip, member.id, now)
        if (daysLate > 0) owe[member.id] = daysLate.toDouble()
    }
    var tampo = topOf(owe, "max")
    var tampoKind = "now"
    if (tampo == null) {
        val maxLate = mutableMapOf<String, Double>()
        confirmed.forEach { payment ->
            if (payment.daysLate > 0) maxLate[payment.from] = maxOf(maxLate[payment.from] ?: 0.0, payment.daysLate.toDouble())
        }
        tampo = topOf(maxLate, "max")
        tampoKind = "past"
    }
    val seen = mutableMapOf<String, Double>()
    (trip.nudges ?: emptyList()).forEach { nudge ->
        if (nudge.status == "seen_zoned" && trip.members.any { it.id == nudge.to }) {
            seen[nudge.to] = (seen[nudge.to] ?: 0.0) + 1
        }
    }
    return WrappedStats(
        total = total,
        count = approved.size,
        days = days,
        perDay = if (days == 0) 0 else Math.round(total / days.toDouble()),
        perHead = if (living == 0) 0 else Math.round(total / living.toDouble()),
        confirmed = confirmed.size,
        financier = topOf(paid, "max"),
        libreMagnet = topOf(libre, "max"),
        fastest = topOf(avg, "min"),
        tampo = tampo,
        tampoKind = tampoKind,
        seenZoner = topOf(seen, "max"),
    )
}

data class BalanceLineItem(
    val id: String,
    val title: String,
    val isLibreForMe: Boolean,
    val myShare: Long,
    val paidByMe: Long,
)

data class MemberMathBreakdown(
    val totalPaidByMe: Long,
    val totalMyConsumption: Long,
    val confirmedSentByMe: Long,
    val confirmedReceivedByMe: Long,
    val netBalance: Long,
    val lineItems: List<BalanceLineItem>,
)

fun explainMemberBalance(trip: Trip, memberId: String): MemberMathBreakdown {
    var paid = 0L
    var consumed = 0L
    val items = mutableListOf<BalanceLineItem>()
    trip.expenses.forEach { expense ->
        if (expense.status != "approved") return@forEach
        val share = sharesOf(trip, expense)[memberId] ?: 0
        val fronted = payersOf(expense).filter { it.id == memberId }.sumOf { it.amount }
        paid += fronted
        consumed += share
        items += BalanceLineItem(expense.id, expense.title, memberId in treatedIds(expense), share, fronted)
    }
    var sent = 0L
    var received = 0L
    trip.payments.forEach { payment ->
        if (payment.status != "confirmed") return@forEach
        if (payment.from == memberId) sent += payment.amount
        if (payment.to == memberId) received += payment.amount
    }
    return MemberMathBreakdown(paid, consumed, sent, received, paid - consumed + sent - received, items)
}
