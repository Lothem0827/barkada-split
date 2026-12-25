package day.tallyto.app.domain

private fun stampExpense(row: Expense): Long {
    var value = row.ts
    row.edits.orEmpty().forEach { if (it.ts > value) value = it.ts }
    val proposed = row.pendingEdit?.ts ?: 0
    if (proposed > value) value = proposed
    return value
}

private fun stampPayment(row: Payment) = row.ts
private fun stampNudge(row: Nudge) = row.ts
private fun stampEmergency(row: EmergencyLogEntry) = row.ts
private fun stampActivity(row: ActivityLogItem) = row.ts

private fun <T> unionById(local: List<T>, remote: List<T>, id: (T) -> String, stamp: (T) -> Long): List<T> {
    val map = linkedMapOf<String, T>()
    remote.forEach { map[id(it)] = it }
    local.forEach { row ->
        val existing = map[id(row)]
        map[id(row)] = if (existing != null && stamp(row) <= stamp(existing)) existing else row
    }
    return map.values.toList()
}

private fun unionIds(left: List<String>?, right: List<String>?) =
    ((left ?: emptyList()) + (right ?: emptyList())).distinct()

private fun <T> dropGone(rows: List<T>, gone: List<String>, id: (T) -> String) =
    if (gone.isEmpty()) rows else rows.filter { id(it) !in gone }

fun mergeActivityLog(local: List<ActivityLogItem>, remote: List<ActivityLogItem>): List<ActivityLogItem> {
    val map = linkedMapOf<String, ActivityLogItem>()
    (remote + local).forEach { row ->
        val existing = map[row.id]
        if (existing == null || row.ts >= existing.ts) map[row.id] = row
    }
    return map.values.sortedByDescending { it.ts }.take(ACTIVITY_LOG_CAP)
}

fun mergeNudges(local: List<Nudge>?, remote: List<Nudge>?): List<Nudge>? {
    if (local.isNullOrEmpty() && remote.isNullOrEmpty()) return local ?: remote
    val map = linkedMapOf<String, Nudge>()
    ((remote ?: emptyList()) + (local ?: emptyList())).forEach { row ->
        val existing = map[row.id]
        if (existing == null) {
            map[row.id] = row
        } else {
            val newer = if (stampNudge(row) > stampNudge(existing)) row else existing
            map[row.id] = newer.copy(
                read = existing.read || row.read,
                status = higherNudgeStatus(existing.status, row.status),
            )
        }
    }
    return map.values.toList()
}

private fun mergeEmergencyLog(local: List<EmergencyLogEntry>, remote: List<EmergencyLogEntry>): List<EmergencyLogEntry> {
    val map = linkedMapOf<String, EmergencyLogEntry>()
    (remote + local).forEach { row ->
        val existing = map[row.id]
        if (existing == null) map[row.id] = row
        else {
            val newer = if (stampEmergency(row) > stampEmergency(existing)) row else existing
            map[row.id] = newer.copy(ack = if (existing.ack == true || row.ack == true) true else newer.ack)
        }
    }
    return map.values.toList()
}

fun omitExpense(trip: Trip, id: String) = trip.copy(
    expenses = trip.expenses.filter { it.id != id },
    deletedExpenseIds = unionIds(trip.deletedExpenseIds, listOf(id)),
)

fun omitPayment(trip: Trip, id: String) = trip.copy(
    payments = trip.payments.filter { it.id != id },
    deletedPaymentIds = unionIds(trip.deletedPaymentIds, listOf(id)),
)

fun mergeTrip(local: Trip, remote: Trip, dirty: Boolean): Trip {
    val members = remote.members.map { remoteMember ->
        val localMember = local.members.find { it.id == remoteMember.id } ?: return@map remoteMember
        remoteMember.copy(
            name = if (dirty) localMember.name else remoteMember.name,
            gcash = localMember.gcash.ifEmpty { remoteMember.gcash },
            claimedByUid = localMember.claimedByUid ?: remoteMember.claimedByUid,
            joinedAt = localMember.joinedAt ?: remoteMember.joinedAt,
            leftAt = localMember.leftAt ?: remoteMember.leftAt,
        )
    }.toMutableList()
    local.members.forEach { localMember ->
        if (members.none { it.id == localMember.id }) members += localMember
    }
    val deletedExpenseIds = unionIds(local.deletedExpenseIds, remote.deletedExpenseIds)
    val deletedPaymentIds = unionIds(local.deletedPaymentIds, remote.deletedPaymentIds)
    val emergencyLog = mergeEmergencyLog(emergencyLogOf(local), emergencyLogOf(remote))
    val activityLog = mergeActivityLog(activityLogOf(local), activityLogOf(remote))
    val base = if (dirty) local else remote
    return base.copy(
        joinCode = (if (dirty) local.joinCode else remote.joinCode).ifEmpty { local.joinCode.ifEmpty { remote.joinCode } },
        members = members,
        expenses = dropGone(unionById(local.expenses, remote.expenses, { it.id }, ::stampExpense), deletedExpenseIds) { it.id },
        payments = dropGone(unionById(local.payments, remote.payments, { it.id }, ::stampPayment), deletedPaymentIds) { it.id },
        nudges = mergeNudges(local.nudges, remote.nudges),
        deletedExpenseIds = deletedExpenseIds,
        deletedPaymentIds = deletedPaymentIds,
        emergencyLog = emergencyLog.ifEmpty { null },
        activityLog = activityLog.ifEmpty { null },
    )
}

fun flushPayload(local: Trip?, remote: Trip?) = when {
    local == null -> null
    remote != null -> mergeTrip(local, remote, true)
    else -> local
}

private fun newerOrMissingExpenses(local: List<Expense>, written: List<Expense>): Boolean {
    val stamps = written.associate { it.id to stampExpense(it) }
    return local.any { it.id !in stamps || stampExpense(it) > (stamps[it.id] ?: 0) }
}

private fun newerOrMissingPayments(local: List<Payment>, written: List<Payment>): Boolean {
    val stamps = written.associate { it.id to stampPayment(it) }
    return local.any { it.id !in stamps || stampPayment(it) > (stamps[it.id] ?: 0) }
}

fun hasUnsyncedRows(local: Trip, written: Trip): Boolean {
    val extraDeletedExpenses = (local.deletedExpenseIds ?: emptyList()).any { it !in (written.deletedExpenseIds ?: emptyList()) }
    val extraDeletedPayments = (local.deletedPaymentIds ?: emptyList()).any { it !in (written.deletedPaymentIds ?: emptyList()) }
    val haveNudges = (written.nudges ?: emptyList()).associateBy { it.id }
    val nudgesUnsynced = (local.nudges ?: emptyList()).any { row ->
        val remote = haveNudges[row.id] ?: return@any true
        row.read != remote.read || row.status != remote.status || row.ts != remote.ts
    }
    return local.treasurer != written.treasurer ||
        newerOrMissingExpenses(local.expenses, written.expenses) ||
        newerOrMissingPayments(local.payments, written.payments) ||
        extraDeletedExpenses || extraDeletedPayments || nudgesUnsynced
}

fun shouldClearDirty(local: Trip?, written: Trip) = local == null || !hasUnsyncedRows(local, written)
