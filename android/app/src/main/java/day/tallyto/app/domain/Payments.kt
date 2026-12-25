package day.tallyto.app.domain

fun canCancelSent(asId: String, trip: Trip, payment: Payment) =
    payment.status == "sent" && (asId == payment.from || asId == trip.treasurer)

fun canRevertConfirmed(asId: String, trip: Trip, payment: Payment) =
    payment.status == "confirmed" && (asId == payment.to || asId == trip.treasurer)

fun canConfirmPayment(asId: String, trip: Trip, payment: Payment) =
    payment.status == "sent" && (asId == payment.to || asId == trip.treasurer)

fun hatianViewerRole(asId: String, treasurerId: String, from: String, to: String) = when (asId) {
    from -> "debtor"
    to -> "creditor"
    treasurerId -> "treasurer_overseeing"
    else -> "uninvolved"
}

fun canCopyTransfer(asId: String, treasurerId: String, from: String, to: String) =
    hatianViewerRole(asId, treasurerId, from, to) == "debtor"

fun canNudgeTransfer(asId: String, treasurerId: String, from: String, to: String): Boolean {
    val role = hatianViewerRole(asId, treasurerId, from, to)
    return role == "creditor" || role == "treasurer_overseeing"
}

fun canMarkTransferSent(asId: String, treasurerId: String, from: String, to: String): Boolean {
    val role = hatianViewerRole(asId, treasurerId, from, to)
    return role == "debtor" || role == "creditor" || role == "treasurer_overseeing"
}

fun canConfirmTransfer(asId: String, treasurerId: String, from: String, to: String): Boolean {
    val role = hatianViewerRole(asId, treasurerId, from, to)
    return role == "creditor" || role == "treasurer_overseeing"
}

fun makeFakeNewsNudge(trip: Trip, payment: Payment, actorId: String, persona: String, now: Long) = Nudge(
    id = uid("n"),
    from = actorId,
    to = payment.from,
    amount = payment.amount,
    persona = persona,
    message = fakeNewsReminder(memberName(trip, payment.from), memberName(trip, actorId), peso(payment.amount), trip.name).take(800),
    ts = now,
    read = false,
    status = "unread",
)

fun applyUndoPayment(trip: Trip, payment: Payment, actorId: String, now: Long, fakeNews: Nudge? = null): Triple<Boolean, Trip, String>? {
    if (canCancelSent(actorId, trip, payment)) return Triple(true, omitPayment(trip, payment.id), "cancel")
    if (canRevertConfirmed(actorId, trip, payment)) {
        val reverted = trip.copy(payments = trip.payments.map {
            if (it.id == payment.id) it.copy(status = "sent", ts = now) else it
        })
        val next = if (fakeNews != null) reverted.copy(nudges = (reverted.nudges ?: emptyList()) + fakeNews) else reverted
        return Triple(true, next, "revert")
    }
    return null
}
