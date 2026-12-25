package day.tallyto.app.domain

import kotlinx.serialization.Serializable
import kotlin.random.Random

const val DAY_MS = 86_400_000L
const val SPLIT_VERSION = 2
const val NUDGE_COOLDOWN_MS = 12 * 60 * 60 * 1000L
const val ACTIVITY_LOG_CAP = 100
val SEED_TRIP_IDS = setOf("t-siargao", "t-baguio")
val AVATARS = listOf("😎", "🏝️", "🍻", "💅", "🏄‍♂️", "🥟", "👑", "🛵", "🌺", "🦈")
val PERSONAS = listOf("default", "conyo", "tita", "corporate", "guilttrip")
val NUDGE_STATUS_RANK = mapOf("unread" to 0, "read" to 1, "seen_zoned" to 2)

@Serializable
data class Member(
    val id: String,
    val name: String,
    val gcash: String = "",
    val claimedByUid: String? = null,
    val joinedAt: Long? = null,
    val leftAt: Long? = null,
)

@Serializable
data class Item(
    val name: String,
    val price: Long,
    val eaters: List<String> = emptyList(),
)

@Serializable
data class EditNote(
    val ts: Long,
    val by: String,
    val note: String,
)

@Serializable
data class PayerPart(
    val id: String,
    val amount: Long,
)

@Serializable
data class TreatGift(
    val id: String,
    val sponsors: List<String>? = null,
    val amount: Long? = null,
)

@Serializable
data class PersonDiscount(
    val id: String,
    val amount: Long,
)

@Serializable
data class ExpenseEditProposal(
    val title: String,
    val amount: Long,
    val sc: Boolean = false,
    val payer: String,
    val method: String,
    val ex: List<String> = emptyList(),
    val items: List<Item> = emptyList(),
    val editedBy: String,
    val ts: Long,
    val splitVersion: Int? = null,
    val participants: List<String>? = null,
    val customKind: String? = null,
    val custom: Map<String, Long>? = null,
    val payers: List<PayerPart>? = null,
    val treats: List<TreatGift>? = null,
    val discounts: List<PersonDiscount>? = null,
)

@Serializable
data class Expense(
    val id: String,
    val title: String,
    val amount: Long,
    val sc: Boolean = false,
    val payer: String,
    val method: String,
    val ex: List<String> = emptyList(),
    val items: List<Item> = emptyList(),
    val addedBy: String,
    val status: String,
    val rejectionReason: String? = null,
    val pendingEdit: ExpenseEditProposal? = null,
    val auditNote: String? = null,
    val ts: Long,
    val at: Long? = null,
    val edits: List<EditNote>? = null,
    val photoUrl: String? = null,
    val photoType: String? = null,
    val splitVersion: Int? = null,
    val participants: List<String>? = null,
    val customKind: String? = null,
    val custom: Map<String, Long>? = null,
    val payers: List<PayerPart>? = null,
    val treats: List<TreatGift>? = null,
    val discounts: List<PersonDiscount>? = null,
)

@Serializable
data class Payment(
    val id: String,
    val from: String,
    val to: String,
    val amount: Long,
    val status: String,
    val ts: Long,
    val daysLate: Int = 0,
)

@Serializable
data class Nudge(
    val id: String,
    val from: String,
    val to: String,
    val amount: Long,
    val persona: String,
    val message: String,
    val ts: Long,
    val read: Boolean = false,
    val status: String = "unread",
)

@Serializable
data class EmergencyLogEntry(
    val id: String,
    val action: String,
    val actorMemberId: String,
    val actorName: String,
    val details: String,
    val ts: Long,
    val ack: Boolean? = null,
)

@Serializable
data class ActivityLogItem(
    val id: String,
    val category: String,
    val icon: String,
    val actorId: String? = null,
    val actorName: String,
    val message: String,
    val amount: Long? = null,
    val ts: Long,
)

@Serializable
data class Trip(
    val id: String,
    val joinCode: String,
    val name: String,
    val treasurer: String,
    val gcash: String = "",
    val open: Boolean = false,
    val roundTo: Int = 0,
    val members: List<Member> = emptyList(),
    val expenses: List<Expense> = emptyList(),
    val payments: List<Payment> = emptyList(),
    val nudges: List<Nudge>? = null,
    val deletedExpenseIds: List<String>? = null,
    val deletedPaymentIds: List<String>? = null,
    val emergencyLog: List<EmergencyLogEntry>? = null,
    val activityLog: List<ActivityLogItem>? = null,
    val coverPhotoUrl: String? = null,
    val wrappedPhotos: List<String>? = null,
)

@Serializable
data class AppState(
    val onboarded: Boolean = false,
    val showTestTools: Boolean = false,
    val profile: Profile = Profile(),
    val lakads: List<Trip> = emptyList(),
    val activeId: String? = null,
    val `as`: String = "",
    val tab: String = "home",
    val offset: Int = 0,
    val persona: String = "default",
    val screenshotMode: Boolean = false,
    val lang: String = "en",
    val authUid: String = "",
    val lastSyncedAt: Long = 0,
    val dirtyIds: List<String> = emptyList(),
    val pinHashes: Map<String, String> = emptyMap(),
    val recoveryPinHash: String = "",
    val mockGoogleEmail: String = "",
    val hiddenTripIds: List<String> = emptyList(),
)

@Serializable
data class Profile(
    val name: String = "",
    val gcash: String = "",
    val avatar: String = "😎",
    val bankNote: String = "",
)

data class Transfer(
    val from: String,
    val to: String,
    val amount: Long,
    val pay: Long,
    val exactAmount: Long,
    val roundingDiff: Long,
)

data class ItemDraft(
    val name: String = "",
    val price: String = "",
    val eaters: List<String> = emptyList(),
)

data class TreatDraft(
    val id: String,
    val sponsors: List<String> = emptyList(),
    val amount: String = "",
)

data class PayerDraft(
    val id: String,
    val amount: String = "",
)

data class ExpenseDraft(
    val id: String? = null,
    val title: String = "",
    val amount: String = "",
    val sc: Boolean = false,
    val payer: String = "",
    val method: String = "even",
    val ex: List<String> = emptyList(),
    val items: List<ItemDraft> = emptyList(),
    val receipt: String = "",
    val note: String = "",
    val photoUrl: String? = null,
    val photoType: String? = null,
    val participants: List<String> = emptyList(),
    val customKind: String = "share",
    val custom: Map<String, String> = emptyMap(),
    val treats: List<TreatDraft> = emptyList(),
    val payers: List<PayerDraft> = emptyList(),
    val discounts: Map<String, String> = emptyMap(),
    val keepLegacy: Boolean = false,
)

data class ActionResult(
    val ok: Boolean,
    val message: String,
    val tripId: String? = null,
)

fun uid(prefix: String = "x"): String {
    val rand = Random.nextInt().toString(36).replace("-", "").take(6)
    val time = System.currentTimeMillis().toString(36).takeLast(4)
    return prefix + rand + time
}

fun isSeedTripId(id: String) = id in SEED_TRIP_IDS

fun emptyState() = AppState()

fun activeMembers(trip: Trip) = trip.members.filter { it.leftAt == null }

fun memberOf(trip: Trip, id: String) = trip.members.find { it.id == id } ?: Member(id, "?", "")

fun memberName(trip: Trip, id: String) = memberOf(trip, id).name

fun gcashOf(trip: Trip, id: String) = memberOf(trip, id).gcash

fun isTreasurer(state: AppState, trip: Trip) = state.`as` == trip.treasurer

fun canEditExpense(state: AppState, trip: Trip, expense: Expense) =
    isTreasurer(state, trip) || expense.addedBy == state.`as`

fun activeTrip(state: AppState) = state.lakads.find { it.id == state.activeId }

fun nameKey(value: String) = value.trim().lowercase()

fun initial(name: String) = (name.trim().firstOrNull() ?: '?').uppercaseChar().toString()

fun digits(value: String) = value.replace(Regex("[^\\d+]"), "")

fun nowTs(state: AppState) = System.currentTimeMillis() + state.offset * DAY_MS

fun activityLogOf(trip: Trip) = trip.activityLog ?: emptyList()

fun emergencyLogOf(trip: Trip) = trip.emergencyLog ?: emptyList()

fun logActivity(trip: Trip, item: ActivityLogItem): Trip {
    val existing = activityLogOf(trip)
    if (existing.any { it.id == item.id }) return trip.copy(activityLog = existing)
    return trip.copy(activityLog = (listOf(item) + existing).take(ACTIVITY_LOG_CAP))
}

fun higherNudgeStatus(left: String, right: String): String {
    val l = NUDGE_STATUS_RANK[left] ?: 0
    val r = NUDGE_STATUS_RANK[right] ?: 0
    return if (l >= r) left else right
}

fun applyNudgeResolution(nudge: Nudge, status: String) =
    nudge.copy(read = true, status = higherNudgeStatus(nudge.status, status))

fun nudgeMatchesPair(nudge: Nudge, debtorId: String, creditorId: String, treasurerId: String) =
    nudge.to == debtorId && (nudge.from == creditorId || nudge.from == treasurerId)

fun hasCooldownNudge(
    nudges: List<Nudge>?,
    debtorId: String,
    creditorId: String,
    treasurerId: String,
    now: Long,
) = (nudges ?: emptyList()).any {
    !it.read && nudgeMatchesPair(it, debtorId, creditorId, treasurerId) && now - it.ts < NUDGE_COOLDOWN_MS
}

fun newestUnreadNudge(nudges: List<Nudge>?, memberId: String): Nudge? {
    var best: Nudge? = null
    for (nudge in nudges ?: emptyList()) {
        if (nudge.to != memberId || nudge.read) continue
        if (best == null || nudge.ts > best.ts) best = nudge
    }
    return best
}

fun findTakenMember(members: List<Member>, candidate: String, exceptId: String? = null): Member? {
    val key = nameKey(candidate)
    if (key.isEmpty()) return null
    return members.find { it.id != exceptId && nameKey(it.name) == key }
}

data class NicknameParse(
    val ok: Boolean,
    val extra: List<String> = emptyList(),
    val existing: String = "",
    val vsYou: Boolean = false,
)

fun collectUniqueNicknames(you: String, others: List<String>): NicknameParse {
    val extra = mutableListOf<String>()
    val youName = you.trim()
    for (part in others) {
        val trimmed = part.trim().take(24)
        if (trimmed.isEmpty()) continue
        val taken = (listOf(youName) + extra).firstOrNull { nameKey(it) == nameKey(trimmed) }
        if (taken != null) return NicknameParse(false, existing = taken, vsYou = nameKey(taken) == nameKey(youName))
        extra += trimmed
    }
    return NicknameParse(true, extra = extra)
}

fun takenNicknameMessage(existing: String, vsYou: Boolean) =
    if (vsYou) "That nickname is already yours." else "$existing is already on this trip."

fun appendEmergencyLog(trip: Trip, entry: EmergencyLogEntry): Trip {
    val existing = emergencyLogOf(trip)
    if (existing.any { it.id == entry.id }) return trip
    return trip.copy(emergencyLog = existing + entry)
}

fun latestEmergencyLog(trip: Trip): EmergencyLogEntry? =
    emergencyLogOf(trip).maxByOrNull { it.ts }

fun unackedCrownPass(trip: Trip, asId: String): EmergencyLogEntry? {
    if (asId != trip.treasurer) return null
    val latest = latestEmergencyLog(trip) ?: return null
    if (latest.action != "crown_passed" || latest.ack == true || latest.actorMemberId == asId) return null
    return latest
}

fun ackEmergencyLog(trip: Trip, entryId: String): Trip {
    val existing = emergencyLogOf(trip)
    return trip.copy(emergencyLog = existing.map { if (it.id == entryId) it.copy(ack = true) else it })
}

fun resolvePairNudges(nudges: List<Nudge>?, debtorId: String, creditorId: String, treasurerId: String): List<Nudge>? {
    if (nudges.isNullOrEmpty()) return nudges
    var changed = false
    val next = nudges.map { nudge ->
        if (nudge.read || !nudgeMatchesPair(nudge, debtorId, creditorId, treasurerId)) nudge
        else {
            changed = true
            applyNudgeResolution(nudge, "read")
        }
    }
    return if (changed) next else nudges
}

fun syncProfileToClaimedMembers(lakads: List<Trip>, profile: Profile, authUid: String, asId: String): Pair<List<Trip>, List<String>> {
    val name = profile.name.trim().take(40)
    val gcash = profile.gcash.trim().take(30)
    val changed = mutableListOf<String>()
    val next = lakads.map { trip ->
        var touched = false
        val members = trip.members.map { member ->
            if (!claimedSeatMatch(member, authUid, asId)) return@map member
            val colliding = if (name.isNotEmpty() && nameKey(name) != nameKey(member.name)) findTakenMember(trip.members, name, member.id) else null
            val nextName = if (name.isNotEmpty() && colliding == null) name else member.name
            val nextGcash = gcash.ifEmpty { member.gcash }
            if (nextName == member.name && nextGcash == member.gcash) member
            else {
                touched = true
                member.copy(name = nextName, gcash = nextGcash)
            }
        }
        if (!touched) trip else {
            changed += trip.id
            trip.copy(members = members)
        }
    }
    return next to changed
}

fun claimMember(trip: Trip, profile: Profile, memberId: String): Triple<Trip, String, Profile> {
    val nick = profile.name.trim().take(40)
    val living = activeMembers(trip)
    val match = living.find { nameKey(it.name) == nameKey(nick) }
    val targetId = if (memberId == "new" && match != null) match.id else memberId
    if (targetId == "new") {
        val id = uid("m")
        return Triple(
            trip.copy(members = trip.members + Member(id, nick.ifEmpty { "?" }, profile.gcash.trim().take(30), joinedAt = System.currentTimeMillis())),
            id,
            profile,
        )
    }
    val member = living.find { it.id == targetId } ?: return Triple(trip, trip.treasurer, profile)
    var nextTrip = trip
    var nextProfile = profile
    if (member.gcash.isEmpty() && profile.gcash.isNotEmpty()) {
        nextTrip = trip.copy(members = trip.members.map { if (it.id == targetId) it.copy(gcash = profile.gcash.trim().take(30)) else it })
    } else if (member.gcash.isNotEmpty() && profile.gcash.isEmpty()) {
        nextProfile = profile.copy(gcash = member.gcash)
    }
    return Triple(nextTrip, targetId, nextProfile)
}

fun claimedSeatMatch(member: Member, authUid: String, asId: String): Boolean {
    if (authUid.isNotEmpty() && member.claimedByUid == authUid) return true
    return asId.isNotEmpty() && member.id == asId
}

fun sanitizeProfile(name: String, gcash: String, avatar: String, bankNote: String = "") = Profile(
    name = name.trim().take(40),
    gcash = gcash.trim().take(30),
    avatar = if (avatar in AVATARS) avatar else "😎",
    bankNote = bankNote.trim().take(80),
)

fun newExpenseDraft(trip: Trip, payer: String): ExpenseDraft {
    val participants = activeMembers(trip).map { it.id }
    return ExpenseDraft(
        payer = payer,
        participants = participants,
        items = listOf(ItemDraft(eaters = participants)),
        payers = listOf(PayerDraft(payer)),
    )
}

fun isSeedRoster(lakads: List<Trip>) = lakads.isNotEmpty() && lakads.all { isSeedTripId(it.id) }
