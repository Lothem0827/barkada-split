package day.tallyto.app.domain

const val MEMBER_NAME_MAX = 24
const val RECENT_BARKADA_CAP = 8
const val MAX_FRIEND_NAMES = 59

fun sanitizeName(value: String) = titleCaseName(value)

fun recentBarkadaNames(lakads: List<Trip>, you: String, already: List<String>, cap: Int = RECENT_BARKADA_CAP): List<String> {
    val seen = mutableSetOf(nameKey(you)).apply { addAll(already.map(::nameKey).filter { it.isNotEmpty() }) }
    val out = mutableListOf<String>()
    for (trip in lakads) {
        if (isSeedTripId(trip.id)) continue
        for (member in trip.members) {
            val key = nameKey(member.name)
            if (key.isEmpty() || key in seen) continue
            seen += key
            out += member.name
            if (out.size >= cap) return out
        }
    }
    return out
}
