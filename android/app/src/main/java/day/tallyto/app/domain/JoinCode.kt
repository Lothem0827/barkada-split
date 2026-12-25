package day.tallyto.app.domain

import java.util.Calendar
import kotlin.random.Random

private const val LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"

fun normalizeJoinCode(raw: String): String {
    val compact = raw.uppercase().replace(Regex("[^A-Z0-9]"), "")
    if (compact.length < 6) return compact
    return compact.take(4) + "-" + compact.substring(4, 6)
}

fun isJoinCode(value: String) = Regex("^[A-Z]{4}-\\d{2}$").matches(normalizeJoinCode(value))

fun parseJoinCodeFromInput(value: String): String? {
    val text = value.trim()
    val urlMatch = Regex("/join/([A-Za-z0-9-]{4,16})", RegexOption.IGNORE_CASE).find(text)
    val raw = urlMatch?.groupValues?.get(1) ?: text
    val code = normalizeJoinCode(raw)
    return if (isJoinCode(code)) code else null
}

fun makeJoinCode(name: String, taken: Iterable<String>): String {
    val used = taken.map { normalizeJoinCode(it) }.toSet()
    val fromName = name.uppercase().replace(Regex("[^A-Z]"), "").take(4)
    val year = Calendar.getInstance().get(Calendar.YEAR).toString().takeLast(2)
    fun pad(base: String): String {
        var out = base
        while (out.length < 4) out += LETTERS[Random.nextInt(LETTERS.length)]
        return out.take(4)
    }
    val preferred = pad(fromName) + "-" + year
    if (preferred !in used) return preferred
    repeat(48) {
        val code = pad(fromName.take(3)) + "-" + year
        if (code !in used) return code
    }
    return pad("") + "-" + (10 + Random.nextInt(90))
}

fun inviteUrl(joinCode: String, seatId: String? = null): String {
    val url = "https://tallyto.day/join/${normalizeJoinCode(joinCode)}"
    return if (seatId != null) "$url?seat=$seatId" else url
}
