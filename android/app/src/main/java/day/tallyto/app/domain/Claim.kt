package day.tallyto.app.domain

import java.security.MessageDigest

fun sanitizeGcash(raw: String) = raw.replace(Regex("[^\\d+\\-\\s]"), "").take(16)

fun isValidGcash(raw: String): Boolean {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return true
    val only = trimmed.replace(Regex("\\D"), "")
    if (only.length < 10 || only.length > 13) return false
    return only.startsWith("09") || only.startsWith("9") || only.startsWith("63")
}

fun gcashLast4(gcash: String): String {
    val only = digits(gcash).replace(Regex("\\D"), "")
    return if (only.length >= 4) only.takeLast(4) else ""
}

fun matchesGcashLast4(gcash: String, secret: String) = gcashLast4(gcash).length == 4 && secret == gcashLast4(gcash)

fun profileFromClaimedSeats(trips: List<Trip>, uidValue: String, current: Profile): Profile {
    if (current.name.trim().isNotEmpty() || uidValue.isEmpty()) return current
    for (trip in trips) {
        val mine = trip.members.find { !it.claimedByUid.isNullOrEmpty() && it.claimedByUid == uidValue } ?: continue
        return sanitizeProfile(mine.name, current.gcash.ifEmpty { mine.gcash }, current.avatar, current.bankNote)
    }
    return current
}

fun resetMemberLock(trip: Trip, memberId: String) =
    trip.copy(members = trip.members.map { if (it.id == memberId) it.copy(claimedByUid = null) else it })

fun seatStatus(member: Member, uidValue: String): String {
    if (member.claimedByUid.isNullOrEmpty()) return "free"
    if (uidValue.isNotEmpty() && member.claimedByUid == uidValue) return "mine"
    return "locked"
}

fun isPin(value: String) = Regex("^\\d{4}$").matches(value)

fun pinKey(tripId: String, memberId: String) = "$tripId:$memberId"

fun hashPin(pin: String, salt: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest("$salt:$pin".toByteArray())
    return digest.joinToString("") { "%02x".format(it) }
}

data class BindResult(
    val ok: Boolean,
    val trip: Trip? = null,
    val asId: String? = null,
    val profile: Profile? = null,
    val reason: String? = null,
)

fun bindSeat(
    trip: Trip,
    memberId: String,
    profile: Profile,
    authUid: String,
    name: String? = null,
    gcash: String? = null,
): BindResult {
    val nick = (name ?: profile.name).trim().take(40)
    val cash = (gcash ?: profile.gcash).trim().take(30)
    val nextProfile = if (cash.isNotEmpty() && profile.gcash.isEmpty()) profile.copy(gcash = cash) else profile

    if (memberId == "new") {
        if (nick.isEmpty()) return BindResult(false, reason = "missing-name")
        if (!trip.open) return BindResult(false, reason = "locked")
        if (activeMembers(trip).size >= 60) return BindResult(false, reason = "max")
        val match = activeMembers(trip).find { it.name.trim().equals(nick, true) }
        if (match != null) return bindSeat(trip, match.id, nextProfile, authUid, gcash = cash)
        val id = uid("m")
        return BindResult(
            true,
            trip.copy(members = trip.members + Member(id, nick, cash, authUid.ifEmpty { null }, System.currentTimeMillis())),
            id,
            nextProfile.copy(name = nick.ifEmpty { nextProfile.name }),
        )
    }

    val member = activeMembers(trip).find { it.id == memberId } ?: return BindResult(false, reason = "missing-seat")
    if (seatStatus(member, authUid) == "locked") return BindResult(false, reason = "locked")
    return BindResult(
        true,
        trip.copy(
            members = trip.members.map {
                if (it.id == memberId) it.copy(gcash = cash.ifEmpty { it.gcash }, claimedByUid = authUid.ifEmpty { it.claimedByUid })
                else it
            },
        ),
        memberId,
        nextProfile.copy(
            name = nextProfile.name.ifEmpty { member.name },
            gcash = cash.ifEmpty { member.gcash.ifEmpty { nextProfile.gcash } },
        ),
    )
}
