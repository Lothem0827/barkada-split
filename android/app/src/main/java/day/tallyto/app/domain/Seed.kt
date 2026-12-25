package day.tallyto.app.domain

fun seed(now: Long = System.currentTimeMillis()): AppState {
    fun ago(days: Int, hours: Int = 0) = now - days * DAY_MS - hours * 3_600_000L
    val members = listOf(
        Member("carl", "Carl", "0917 555 0101"),
        Member("mel", "Mel", "0918 555 0142"),
        Member("jam", "Jam", ""),
        Member("pals", "Pals", "0920 555 0199"),
    )
    val all = members.map { it.id }
    val siargao = Trip(
        id = "t-siargao",
        joinCode = "SIAR-26",
        name = "Siargao Surf Lakad",
        treasurer = "carl",
        gcash = "0917 555 0101",
        open = false,
        roundTo = 0,
        members = members,
        expenses = listOf(
            Expense("e1", "Van to General Luna", 350000, false, "carl", "even", addedBy = "carl", status = "approved", ts = ago(16, 3)),
            Expense(
                "e2", "Lechon dinner by the beach", 193500, true, "mel", "item",
                items = listOf(
                    Item("Lechon kawali", 68000, all),
                    Item("Sinigang na hipon", 52000, listOf("carl", "mel", "jam")),
                    Item("Halo-halo x3", 28500, listOf("mel", "jam", "pals")),
                    Item("San Mig bucket", 45000, listOf("carl", "jam", "pals")),
                ),
                addedBy = "mel", status = "approved", ts = ago(15, 2),
            ),
            Expense("e3", "Surf lessons", 400000, false, "jam", "exclude", ex = listOf("pals"), addedBy = "jam", status = "approved", ts = ago(14)),
            Expense("e4", "Birthday cake ni Pals", 120000, false, "jam", "libre", ex = listOf("pals"), addedBy = "jam", status = "approved", ts = ago(13)),
            Expense("e5", "Island hopping boat", 499999, false, "carl", "even", addedBy = "carl", status = "approved", ts = ago(12)),
            Expense("e6", "Pasalubong na danggit", 75000, false, "pals", "even", addedBy = "pals", status = "pending", ts = ago(1)),
        ),
        payments = listOf(
            Payment("p1", "pals", "jam", 30000, "confirmed", ago(11), 1),
            Payment("p2", "jam", "carl", 50000, "confirmed", ago(6), 5),
            Payment("p3", "pals", "carl", 20000, "sent", ago(1), 9),
        ),
    )
    val baguio = Trip(
        id = "t-baguio",
        joinCode = "BAGU-26",
        name = "Baguio Strawberry Run",
        treasurer = "carl",
        gcash = "0917 555 0101",
        open = true,
        roundTo = 100,
        members = listOf(
            Member("carl", "Carl", "0917 555 0101"),
            Member("mel", "Mel", ""),
            Member("jam", "Jam", ""),
        ),
        expenses = listOf(
            Expense("b1", "Transient sa Session Road", 540050, false, "carl", "even", addedBy = "carl", status = "approved", ts = ago(4)),
            Expense("b2", "Strawberry taho + ube jam", 68525, false, "jam", "even", addedBy = "jam", status = "approved", ts = ago(3)),
        ),
    )
    return AppState(
        onboarded = true,
        showTestTools = true,
        profile = Profile("Carl", "0917 555 0101", "😎"),
        lakads = listOf(siargao, baguio),
        activeId = "t-siargao",
        `as` = "carl",
        tab = "gastos",
    )
}
