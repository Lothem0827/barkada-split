package day.tallyto.app.domain

private val roastSeeds = mutableMapOf<String, Int>()

fun wrappedRoastSeed(tripId: String) = roastSeeds[tripId] ?: 0

fun cycleWrappedRoast(tripId: String): Int {
    val next = wrappedRoastSeed(tripId) + 1
    roastSeeds[tripId] = next
    return next
}

fun signTaliNudge(body: String): String {
    val text = body.trimEnd()
    if (text.isEmpty()) return TALI_NUDGE_SIGNATURE
    if (text.contains(TALI_NUDGE_SIGNATURE)) return text
    return "$text\n\n$TALI_NUDGE_SIGNATURE"
}

fun personaMood(persona: String) = when (persona) {
    "conyo" -> "conyo"
    "tita" -> "tita"
    "guilttrip" -> "tampo"
    "corporate" -> "detective"
    else -> "chill"
}

private fun newestSeenZonedByViewer(trip: Trip, viewerId: String): Nudge? {
    var latest: Nudge? = null
    for (nudge in trip.nudges ?: emptyList()) {
        if (nudge.from != viewerId || nudge.status != "seen_zoned") continue
        if (latest == null || nudge.ts > latest.ts) latest = nudge
    }
    return latest
}

private fun viewerDebt(trip: Trip, viewerId: String): Transfer? {
    val rows = transfers(trip).filter { it.from == viewerId }
    if (rows.isEmpty()) return null
    return rows.maxBy { it.amount }
}

fun getHeroCommentary(trip: Trip, viewerId: String, activeTab: String, now: Long): Pair<String, List<String>> {
    val pendingCount = pendingQueueCount(trip, viewerId)
    if (viewerId == trip.treasurer && pendingCount > 0) {
        val n = pendingCount.toString()
        return "detective" to listOf(
            "Psst Ingat-Yaman, may $n pending gastos sa pouch ko na kailangan ng approval mo!",
            "$n resibo sa pouch — approve mo na Ingat-Yaman, para walang tampo.",
            "Naka-pending pa ang $n gastos. Ikaw ang huling hadlang, treasurer.",
        )
    }
    newestSeenZonedByViewer(trip, viewerId)?.let { seen ->
        val debtor = memberName(trip, seen.to)
        return "tampo" to listOf(
            "Huli! Na-SEEN ZONE ni $debtor yung parinig mo. Gusto mo kulitin ko ulit?",
            "Si $debtor seen-zone artist. I-send ko ulit yung parinig?",
            "Read na, bayad wala. $debtor chill na chill. Kulitin ulit?",
        )
    }
    val net = balances(trip)[viewerId] ?: 0
    val days = daysOwed(trip, viewerId, now)
    val debt = viewerDebt(trip, viewerId)
    if (net < 0 && days >= 3 && debt != null) {
        val name = memberName(trip, viewerId)
        val creditor = memberName(trip, debt.to)
        val amount = peso(debt.pay)
        return "tita" to listOf(
            "Huy $name, $days days na yung $amount mo kay $creditor. Baka ma-FO tayo niyan, magbayad ka na!",
            "$days days na, $name. $amount kay $creditor — GCash mo, let's go.",
            "Tita mode ON. $amount mo kay $creditor hindi magbabayad nang kusa.",
        )
    }
    val stats = wrappedStats(trip, now)
    if (transfers(trip).isEmpty() && stats.count > 0) {
        return "fiesta" to listOf(
            "Quits na lahat! Nakakapit na ulit tayo sa isa't isa. Ready na ang Lakad Wrapped!",
            "Walang utang, walang tampo. Screenshot na 'yang Wrapped!",
            "Quits. Tali's pouch is empty of drama. Share the receipt.",
        )
    }
    if (stats.count > 0 && stats.financier != null) {
        val top = memberName(trip, stats.financier.id)
        val topAmount = peso(stats.financier.value.toLong())
        val tabHint = if (activeTab == "hatian") "Hatian na, bayaran na." else "Resibo complete, isda next."
        return "chill" to listOf(
            "Grabe si $top, nag-abono na ng $topAmount! Bigyan niyo naman ng isda 'yan!",
            "Wallet carrier: $top ($topAmount). Ibalik niyo yung isda, guys.",
            "Si $top ang ATM ng barkada. $topAmount inabono. $tabHint",
        )
    }
    val emptyHint = if (activeTab == "hatian") "Wala pang singilin sa hatian. First gastos, go!" else "Ready na ang pouch ko. Magdagdag na kayo ng first gastos!"
    return "chill" to listOf(emptyHint, "Wala pang resibo. First unli on me? Joke. Log niyo na.")
}

private fun <T> roastPick(list: List<T>, seed: Int) = list[kotlin.math.abs(seed) % list.size]

fun getWrappedVerdict(trip: Trip, now: Long, seed: Int): String {
    val stats = wrappedStats(trip, now)
    fun nameOf(id: String) = memberName(trip, id)
    val financier = stats.financier?.let { nameOf(it.id) }
    val financierAmt = stats.financier?.let { peso(it.value.toLong()) }
    val libre = stats.libreMagnet?.let { nameOf(it.id) }
    val tampo = stats.tampo?.let { nameOf(it.id) }
    val seen = stats.seenZoner?.let { nameOf(it.id) }
    val total = peso(stats.total)
    val perHead = peso(stats.perHead)
    val openers = listOf(
        if (financier != null && financierAmt != null) "Si $financier ang otter-in-chief ng wallet — $financierAmt inabono." else "${trip.name}: $total all-in, $perHead per head.",
        if (stats.count > 0) "${stats.count} resibo, $total ang laman ng pouch ni Tali." else "Walang resibo, pero may chismis pa rin.",
        if (financier != null) "ATM ng barkada: $financier. Ibalik niyo na yung isda." else "Walang financier — pantay-pantay ang gutom.",
    )
    val closers = listOf(
        if (tampo != null) "Longest tampo: $tampo. Hold hands ulit, wag drift." else "Walang tampo legend. Nakakapit pa tayo.",
        if (libre != null) "Libre magnet: $libre. Next round, iba naman." else "Walang libre magnet — next unli, split na.",
        if (seen != null) "$seen seen-zone champion. Tali will remember that." else "Zero seen-zone. Ang husay ninyo mag-reply.",
        "Lakad Wrapped ready. Screenshot, post, then mag-isda.",
    )
    return roastPick(openers, seed) + " " + roastPick(closers, seed + 1)
}
