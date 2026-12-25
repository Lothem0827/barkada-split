package day.tallyto.app.domain

fun hydrateState(raw: AppState?): AppState {
    val row = raw ?: return emptyState()
    val lakads = row.lakads.mapNotNull {
        try {
            sanitizeTrip(it)
        } catch (_: Exception) {
            null
        }
    }
    val tab = if (row.tab in setOf("home", "gastos", "hatian", "barkada", "activity")) row.tab else "home"
    val persona = if (row.persona in PERSONAS) row.persona else "default"
    return row.copy(
        lakads = lakads,
        tab = tab,
        persona = persona,
        lang = "en",
        screenshotMode = false,
        profile = sanitizeProfile(row.profile.name, row.profile.gcash, row.profile.avatar, row.profile.bankNote),
        showTestTools = row.showTestTools || isSeedRoster(lakads) && row.onboarded,
    )
}
