package day.tallyto.app.domain

import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.net.URLDecoder
import java.net.URLEncoder
import java.util.Base64

val tallyJson = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
    explicitNulls = false
}

fun isKeepablePhotoUrl(value: String?): Boolean {
    if (value.isNullOrEmpty()) return false
    if (value.startsWith("https://") && value.length <= 500 && !Regex("[\\s<>]").containsMatchIn(value)) return true
    return Regex("^data:image/(jpeg|jpg|png|webp);base64,", RegexOption.IGNORE_CASE).containsMatchIn(value) && value.length <= 150_000
}

fun stripHeavyPhotos(trip: Trip): Trip {
    fun keep(url: String?) = url != null && !url.startsWith("data:") && url.length <= 2000
    return trip.copy(
        expenses = trip.expenses.map { expense ->
            if (keep(expense.photoUrl)) expense else expense.copy(photoUrl = null, photoType = null)
        },
        coverPhotoUrl = if (keep(trip.coverPhotoUrl)) trip.coverPhotoUrl else null,
        wrappedPhotos = trip.wrappedPhotos?.filter { keep(it) }?.ifEmpty { null },
    )
}

fun exportTrip(trip: Trip): String {
    val json = tallyJson.encodeToString(stripHeavyPhotos(trip))
    return Base64.getEncoder().encodeToString(URLEncoder.encode(json, "UTF-8").toByteArray(Charsets.UTF_8))
}

fun importTrip(code: String): Trip {
    val tokens = Regex("[A-Za-z0-9+/=]{16,}").findAll(code.replace(Regex("\\s+"), "")).map { it.value }.toList()
    if (tokens.isEmpty()) throw IllegalArgumentException("NO_CODE")
    val token = tokens.maxBy { it.length }
    val obj = try {
        val decoded = String(Base64.getDecoder().decode(token), Charsets.UTF_8)
        tallyJson.decodeFromString<Trip>(URLDecoder.decode(decoded, "UTF-8"))
    } catch (_: Exception) {
        throw IllegalArgumentException("BAD_CODE")
    }
    return sanitizeTrip(obj)
}

fun importErrorMessage(error: Throwable): String = when (error.message) {
    "NO_CODE" -> "No trip code found. Paste the whole code."
    "BAD_CODE" -> "That code is broken or cut off. Copy the whole thing again."
    else -> "Invalid trip code: ${error.message ?: ""}"
}

fun sanitizeTrip(trip: Trip): Trip {
    val members = trip.members.distinctBy { it.id }.take(60)
    if (members.isEmpty()) throw IllegalArgumentException("not a trip")
    val ids = members.map { it.id }.toSet()
    val treasurer = if (trip.treasurer in ids) trip.treasurer else members.first().id
    val rawCode = normalizeJoinCode(trip.joinCode)
    val joinCode = if (isJoinCode(rawCode)) rawCode else trip.joinCode
    return trip.copy(
        name = trip.name.trim().take(60).ifEmpty { "Lakad" },
        treasurer = treasurer,
        members = members,
        expenses = trip.expenses.take(1000).filter { it.payer in ids }.map { expense ->
            expense.copy(
                title = expense.title.take(80),
                method = if (expense.method in setOf("even", "item", "exclude", "libre", "custom")) expense.method else "even",
                status = when (expense.status) {
                    "pending" -> "pending"
                    "rejected" -> "rejected"
                    else -> "approved"
                },
                photoUrl = if (isKeepablePhotoUrl(expense.photoUrl)) expense.photoUrl else null,
                photoType = if (expense.photoType == "receipt" || expense.photoType == "memory") expense.photoType else null,
            )
        },
        payments = trip.payments.take(2000).filter { it.from in ids && it.to in ids && it.from != it.to },
        nudges = trip.nudges?.take(500),
        joinCode = joinCode.ifEmpty { makeJoinCode(trip.name, emptyList()) },
        coverPhotoUrl = if (isKeepablePhotoUrl(trip.coverPhotoUrl)) trip.coverPhotoUrl else null,
        wrappedPhotos = trip.wrappedPhotos?.filter { isKeepablePhotoUrl(it) }?.take(4),
        roundTo = if (trip.roundTo in setOf(0, 100, 500)) trip.roundTo else 0,
    )
}
