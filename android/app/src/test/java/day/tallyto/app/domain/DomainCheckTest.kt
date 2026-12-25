package day.tallyto.app.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DomainCheckTest {
    private fun checkTrip(trip: Trip, label: String) {
        val bals = balances(trip)
        assertEquals("$label: balances sum to 0", 0L, bals.values.sum())
        trip.expenses.forEach { expense ->
            val shares = sharesOf(trip, expense)
            assertEquals("$label: shares of ${expense.title}", totalOf(expense), shares.values.sum())
            shares.values.forEach { assertTrue("$label: integer shares", it >= 0) }
        }
        val left = bals.toMutableMap()
        transfers(trip).forEach { row ->
            assertTrue(row.amount > 0)
            left[row.from] = (left[row.from] ?: 0) + row.amount
            left[row.to] = (left[row.to] ?: 0) - row.amount
        }
        left.forEach { (id, value) -> assertEquals("$label: transfers clear $id", 0L, value) }
        val back = importTrip(exportTrip(trip))
        assertEquals("$label: round-trip id", trip.id, back.id)
        assertEquals("$label: round-trip expenses", trip.expenses.size, back.expenses.size)
        wrappedStats(trip)
        trip.members.forEach { member ->
            val math = explainMemberBalance(trip, member.id)
            assertEquals("$label: math net ${member.id}", bals[member.id], math.netBalance)
            assertEquals(
                "$label: math identity ${member.id}",
                math.totalPaidByMe - math.totalMyConsumption + math.confirmedSentByMe - math.confirmedReceivedByMe,
                math.netBalance,
            )
        }
    }

    @Test
    fun seedTripsBalance() {
        val state = seed(1_700_000_000_000)
        state.lakads.forEach { checkTrip(it, it.name) }
        val pals = explainMemberBalance(state.lakads[0], "pals")
        assertEquals(true, pals.lineItems.find { it.id == "e4" }?.isLibreForMe)
        assertFalse(pals.lineItems.any { it.id == "e6" })
    }

    @Test
    fun emptyTripWrapped() {
        val empty = Trip("t-empty", "EMPT-00", "Empty", "a", members = listOf(Member("a", "A")))
        val stats = wrappedStats(empty)
        assertEquals(0L, stats.total)
        checkTrip(empty, "empty")
    }

    @Test
    fun pesoAndParse() {
        assertEquals("₱12.50", peso(1250))
        assertEquals(1250L, parsePeso("12.50"))
        assertEquals(1250L, parsePeso("₱12.50"))
    }

    @Test
    fun joinCodes() {
        assertEquals("SIAR-26", normalizeJoinCode("siar26"))
        assertTrue(isJoinCode("SIAR-26"))
        assertEquals("SIAR-26", parseJoinCodeFromInput("https://tallyto.day/join/SIAR-26"))
        assertEquals("https://tallyto.day/join/SIAR-26", inviteUrl("SIAR-26"))
    }

    @Test
    fun distributeKeepsTotal() {
        val shares = distribute(100, mapOf("a" to 1L, "b" to 1L, "c" to 1L))
        assertEquals(100L, shares.values.sum())
    }

    @Test
    fun mergeKeepsDirtyLocalName() {
        val local = seed().lakads[0].copy(name = "Local")
        val remote = seed().lakads[0].copy(name = "Remote")
        assertEquals("Local", mergeTrip(local, remote, true).name)
        assertEquals("Remote", mergeTrip(local, remote, false).name)
    }

    @Test
    fun gcashAndPin() {
        assertTrue(isValidGcash("09175550101"))
        assertTrue(isPin("1234"))
        assertFalse(isPin("12"))
        assertEquals(hashPin("1234", "salt"), hashPin("1234", "salt"))
    }

    @Test
    fun reminderHasSignature() {
        val text = reminder("default", 0, "Mel", "Carl", "₱10.00", "Siargao", "1 day", "0917")
        assertTrue(text.contains(TALI_NUDGE_SIGNATURE))
    }

    @Test
    fun moneyHelpersMatchPwa() {
        val split = distribute(100, mapOf("a" to 1L, "b" to 1L, "c" to 1L))
        assertEquals(34L, split["a"])
        assertEquals(33L, split["b"])
        assertEquals(33L, split["c"])
        assertEquals(125050L, parsePeso("1,250.5"))
        assertEquals(null, parsePeso("12.345"))
        assertEquals("₱1,234,567.89", peso(123456789))
        assertEquals("0917-555-0142", sanitizeGcash("abc0917-555-0142"))
        assertTrue(isValidGcash(""))
        assertTrue(isValidGcash("09175550142"))
        assertTrue(isValidGcash("+639175550142"))
        assertFalse(isValidGcash("abc"))
    }

    @Test
    fun roundToKeepsExactThenRoundsUp() {
        fun owedTrip(cents: Long, roundTo: Int) = Trip(
            id = "t-round",
            joinCode = "RNDD-00",
            name = "Round",
            treasurer = "a",
            roundTo = roundTo,
            members = listOf(Member("a", "A"), Member("b", "B")),
            expenses = listOf(Expense("e1", "x", cents * 2, false, "a", "even", addedBy = "a", status = "approved", ts = 1)),
        )
        val keep = transfers(owedTrip(200, 500))[0]
        assertEquals(200L, keep.amount)
        assertEquals(200L, keep.pay)
        assertEquals(0L, keep.roundingDiff)
        val up = transfers(owedTrip(300, 500))[0]
        assertEquals(300L, up.amount)
        assertEquals(500L, up.pay)
        assertEquals(300L, up.exactAmount)
        assertEquals(200L, up.roundingDiff)
    }

    @Test
    fun sulkMeterLevels() {
        assertEquals(listOf(0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4), listOf(0, 1, 2, 3, 4, 5, 6, 7, 13, 14, 99).map(::lvl))
    }

    @Test
    fun importRejectsBrokenCodes() {
        try {
            importTrip("not a code at all")
            throw AssertionError("expected NO_CODE")
        } catch (error: IllegalArgumentException) {
            assertEquals("NO_CODE", error.message)
        }
        try {
            importTrip(java.util.Base64.getEncoder().encodeToString("%7B%22id%22%3A1%7D".toByteArray()))
            throw AssertionError("expected BAD_CODE")
        } catch (_: IllegalArgumentException) {
        }
    }

    @Test
    fun emptyStateStartsUnonboarded() {
        assertFalse(emptyState().onboarded)
        assertEquals(0, emptyState().lakads.size)
    }

    @Test
    fun fuzzTripsKeepInvariants() {
        val rnd = java.util.Random(7)
        repeat(40) { k ->
            val n = 1 + rnd.nextInt(8)
            val members = (0 until n).map { Member("m$it", "M$it") }
            val ids = members.map { it.id }
            val methods = listOf("even", "item", "exclude", "libre")
            val expenses = (0 until rnd.nextInt(6)).map { i ->
                val method = methods[rnd.nextInt(4)]
                val items = if (method == "item") {
                    (0..rnd.nextInt(4)).map { j ->
                        Item("i$j", (1 + rnd.nextInt(500000)).toLong(), ids.filter { rnd.nextBoolean() })
                    }
                } else {
                    emptyList()
                }
                val amount = if (method == "item") items.sumOf { it.price } else (1 + rnd.nextInt(1_000_000)).toLong()
                Expense(
                    id = "e$i",
                    title = "E$i",
                    amount = amount,
                    sc = rnd.nextDouble() < 0.4,
                    payer = ids[rnd.nextInt(n)],
                    method = method,
                    ex = if (method == "exclude" || method == "libre") listOf(ids[rnd.nextInt(n)]) else emptyList(),
                    items = items,
                    addedBy = ids[0],
                    status = if (rnd.nextDouble() < 0.85) "approved" else "pending",
                    ts = System.currentTimeMillis() - rnd.nextInt(30) * DAY_MS,
                )
            }
            val trip = Trip(
                id = "t$k",
                joinCode = "FUZZ-00",
                name = "Fuzz",
                treasurer = ids[0],
                roundTo = listOf(0, 100, 500)[rnd.nextInt(3)],
                members = members,
                expenses = expenses,
            )
            checkTrip(trip, "fuzz $k")
        }
    }
}
