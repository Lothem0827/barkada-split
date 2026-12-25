package day.tallyto.app.domain

import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToLong

fun peso(cents: Long): String {
    var value = cents
    val neg = value < 0
    value = abs(value)
    val whole = NumberFormat.getIntegerInstance(Locale("en", "PH")).format(value / 100)
    return (if (neg) "−" else "") + "₱" + whole + "." + (value % 100).toString().padStart(2, '0')
}

fun parsePeso(raw: String): Long? {
    val text = raw.replace(Regex("[,₱\\s]"), "")
    if (text.isEmpty() || text == "." || !Regex("^\\d*(\\.\\d{0,2})?$").matches(text)) return null
    val parts = text.split(".")
    val whole = parts[0].ifEmpty { "0" }.toLong()
    val frac = ((parts.getOrNull(1) ?: "") + "00").take(2).toLong()
    return whole * 100 + frac
}

fun parsePercent(raw: String): Long? {
    val text = raw.replace(Regex("[%\\s]"), "")
    if (text.isEmpty() || text == "." || !Regex("^\\d*(\\.\\d{0,2})?$").matches(text)) return null
    val parts = text.split(".")
    val whole = parts[0].ifEmpty { "0" }.toLong()
    val frac = ((parts.getOrNull(1) ?: "") + "00").take(2).toLong()
    return whole * 100 + frac
}

private fun moneyFieldError(raw: String): String? {
    val text = raw.replace(Regex("[,₱\\s]"), "")
    if (Regex("\\.\\d{3,}").containsMatchIn(text)) return "decimals"
    val amount = parsePeso(raw)
    if (amount == null || amount <= 0) return "amount"
    return null
}

fun titleCaseText(value: String): String {
    return value.trim().replace(Regex("\\s+"), " ").split(" ").joinToString(" ") { word ->
        val chars = word.toList()
        val first = chars.indexOfFirst { it.isLetter() }
        if (first < 0) word
        else if (word == word.uppercase() && word != word.lowercase()) word
        else chars.mapIndexed { i, ch ->
            when {
                i == first -> ch.uppercaseChar()
                ch.isLetter() -> ch.lowercaseChar()
                else -> ch
            }
        }.joinToString("")
    }
}

fun titleCaseName(value: String) = titleCaseText(value.replace(Regex("[<>]"), "")).take(24)

data class DraftExpense(
    val title: String,
    val amount: Long,
    val sc: Boolean,
    val payer: String,
    val method: String,
    val ex: List<String>,
    val items: List<Item>,
    val splitVersion: Int? = SPLIT_VERSION,
    val participants: List<String>? = null,
    val customKind: String? = null,
    val custom: Map<String, Long>? = null,
    val payers: List<PayerPart>? = null,
    val treats: List<TreatGift>? = null,
    val discounts: List<PersonDiscount>? = null,
)

fun DraftExpense.toExpense(
    id: String,
    addedBy: String,
    status: String,
    ts: Long,
    photoUrl: String? = null,
    photoType: String? = null,
) = Expense(
    id = id,
    title = title,
    amount = amount,
    sc = sc,
    payer = payer,
    method = method,
    ex = ex,
    items = items,
    addedBy = addedBy,
    status = status,
    ts = ts,
    at = ts,
    photoUrl = photoUrl,
    photoType = photoType,
    splitVersion = splitVersion,
    participants = participants,
    customKind = customKind,
    custom = custom,
    payers = payers,
    treats = treats,
    discounts = discounts,
)

private fun treatCycle(treats: List<TreatGift>): Boolean {
    val cover = treats.associate { it.id to (it.sponsors ?: emptyList()) }
    val seen = mutableSetOf<String>()
    val stack = mutableSetOf<String>()
    fun walk(id: String): Boolean {
        if (id in stack) return true
        if (id in seen) return false
        seen += id
        stack += id
        for (sponsor in cover[id] ?: emptyList()) {
            if (sponsor in cover && walk(sponsor)) return true
        }
        stack -= id
        return false
    }
    return treats.any { walk(it.id) }
}

fun draftToExpense(trip: Trip, draft: ExpenseDraft, existing: Expense? = null): Pair<DraftExpense, List<String>> {
    if (draft.keepLegacy && existing != null && existing.splitVersion != 2) {
        val amount = if (existing.method == "item") existing.items.sumOf { it.price } else parsePeso(draft.amount) ?: 0
        val amountErr = if (existing.method == "item") null else moneyFieldError(draft.amount)
        val errs = mutableListOf<String>()
        if (draft.title.trim().isEmpty()) errs += "title"
        if (amountErr != null) errs += if (amountErr == "decimals") "decimals" else "amount"
        if (trip.members.none { it.id == draft.payer }) errs += "payer"
        return DraftExpense(
            title = titleCaseText(draft.title).take(80),
            amount = if (existing.method == "item") existing.amount else if (amount > 0) amount else 0,
            sc = draft.sc,
            payer = draft.payer,
            method = existing.method,
            ex = existing.ex,
            items = existing.items,
            splitVersion = null,
        ) to errs
    }

    val errs = mutableListOf<String>()
    val items = mutableListOf<Item>()
    val roster = trip.members.map { it.id }
    val participants = roster.filter { it in draft.participants }
    var amount = 0L
    if (draft.title.trim().isEmpty()) errs += "title"
    if (participants.isEmpty()) errs += "participants"
    if (draft.method == "item") {
        if (draft.items.isEmpty()) errs += "items"
        draft.items.forEachIndexed { index, item ->
            val priceErr = moneyFieldError(item.price)
            val price = parsePeso(item.price) ?: 0
            if (priceErr != null) errs += if (priceErr == "decimals") "item-decimals-$index" else "item-price-$index"
            val eaters = item.eaters.filter { it in participants }
            if (eaters.isEmpty()) errs += "item-eaters-$index"
            items += Item(item.name.trim().take(60).ifEmpty { "Item ${index + 1}" }, if (price > 0) price else 0, eaters)
        }
        amount = items.sumOf { it.price }
    } else {
        amount = parsePeso(draft.amount) ?: 0
        val amountErr = moneyFieldError(draft.amount)
        if (amountErr != null) errs += if (amountErr == "decimals") "decimals" else "amount"
    }

    val method = if (draft.method == "item" || draft.method == "custom") draft.method else "even"
    val custom = linkedMapOf<String, Long>()
    if (method == "custom") {
        var sum = 0L
        participants.forEach { id ->
            val raw = draft.custom[id] ?: ""
            when (draft.customKind) {
                "amount" -> {
                    if (raw.trim().isEmpty()) return@forEach
                    val value = parsePeso(raw)
                    if (value == null || value < 0) errs += "custom" else {
                        custom[id] = value
                        sum += value
                    }
                }
                "percent" -> {
                    val value = parsePercent(raw)
                    if (value == null || value < 0) errs += "custom" else {
                        custom[id] = value
                        sum += value
                    }
                }
                else -> {
                    val value = raw.toIntOrNull()
                    if (value == null || value <= 0) errs += "custom" else {
                        custom[id] = value.toLong()
                        sum += value
                    }
                }
            }
        }
        if (draft.customKind == "amount" && sum != amount) errs += "custom-sum"
        if (draft.customKind == "percent" && sum != 10000L) errs += "custom-percent"
        if (draft.customKind == "share" && sum <= 0) errs += "custom"
    }

    val discounts = mutableListOf<PersonDiscount>()
    participants.forEach { id ->
        val raw = draft.discounts[id]
        if (raw.isNullOrBlank()) return@forEach
        val value = parsePeso(raw)
        if (value == null || value < 0) errs += "discount"
        else if (value > 0) discounts += PersonDiscount(id, value)
    }

    val treats = mutableListOf<TreatGift>()
    draft.treats.forEach { treat ->
        if (treat.id !in participants) return@forEach
        val sponsors = treat.sponsors.filter { it in participants }
        if (treat.id in sponsors) errs += "treat-self"
        var gift = TreatGift(treat.id, sponsors.ifEmpty { null })
        if (treat.amount.trim().isNotEmpty()) {
            val value = parsePeso(treat.amount)
            if (value == null || value <= 0) errs += "treat" else gift = gift.copy(amount = value)
        }
        treats += gift
    }
    if (treats.isNotEmpty() && treats.size >= participants.size) errs += "treat-all"
    val cycleTreats = treats.map { treat ->
        treat.copy(sponsors = if (!treat.sponsors.isNullOrEmpty()) treat.sponsors else participants.filter { id -> treats.none { it.id == id } })
    }
    if (treatCycle(cycleTreats)) errs += "treat-cycle"

    val sc = draft.sc
    val discountSum = discounts.sumOf { it.amount }
    if (discountSum > amount) errs += "discount"
    val net = maxOf(0, amount - discountSum)
    val bill = net + if (sc) Math.round(net / 10.0) else 0

    val payerRows = draft.payers.filter { it.id in roster }
    val payers = mutableListOf<PayerPart>()
    if (payerRows.size > 1) {
        var paid = 0L
        payerRows.forEach { row ->
            val value = parsePeso(row.amount)
            if (value == null || value <= 0) errs += "payers" else {
                payers += PayerPart(row.id, value)
                paid += value
            }
        }
        if (paid != bill) errs += "payers-sum"
    }
    val payer = payers.firstOrNull()?.id ?: draft.payer
    if (payer !in roster) errs += "payer"
    if (amount > 100_000_000_000L) errs += "too-big"

    val preview = DraftExpense(
        title = titleCaseText(draft.title).take(80),
        amount = if (amount > 0) amount else 0,
        sc = sc,
        payer = payer,
        method = method,
        ex = emptyList(),
        items = if (method == "item") items else emptyList(),
        splitVersion = SPLIT_VERSION,
        participants = participants,
        customKind = if (method == "custom") draft.customKind else null,
        custom = if (method == "custom") custom else null,
        payers = if (payers.size > 1) payers else null,
        treats = treats.ifEmpty { null },
        discounts = discounts.ifEmpty { null },
    )

    if (errs.isEmpty() && preview.amount > 0) {
        val expense = preview.toExpense("preview", "preview", "approved", existing?.at ?: 1)
        val shares = sharesOf(trip, expense)
        if (shares.values.sum() != totalOf(expense)) errs += "split"
        treats.forEach { treat ->
            val before = sharesOf(trip, expense.copy(treats = null, at = existing?.at ?: 1))
            val cap = before[treat.id] ?: 0
            if (treat.amount != null && treat.amount > cap) errs += "treat-amount"
            if (cap <= 0) errs += "treat"
        }
        discounts.forEach { row ->
            val before = sharesOf(trip, expense.copy(discounts = null, treats = null, sc = false, at = existing?.at ?: 1))
            if (row.amount > (before[row.id] ?: 0)) errs += "discount"
        }
    }
    return preview to errs
}

fun draftErrorMessage(errs: List<String>): String {
    val first = errs.firstOrNull() ?: return "Check the form and try again."
    return when {
        first == "title" -> "Give this expense a name."
        first == "items" -> "Add at least one item."
        first.startsWith("item-decimals-") || first == "decimals" -> "Up to 2 decimal places (centavos, e.g. ₱12.50)"
        first.startsWith("item-price-") || first == "amount" -> "Enter an amount higher than ₱0.00"
        first.startsWith("item-eaters-") -> "Item ${first.removePrefix("item-eaters-").toInt() + 1}: who ate this?"
        first == "participants" -> "Pick at least one person to split this."
        first == "custom" || first == "custom-sum" -> "Custom amounts must add up to the bill."
        first == "custom-percent" -> "Percentages must add up to 100%."
        first == "treat" || first == "treat-all" -> "Someone has to cover the treat."
        first == "treat-self" -> "A person cannot cover their own treat."
        first == "treat-cycle" -> "Treats cannot cover each other in a loop."
        first == "treat-amount" -> "A treat cannot be more than that person's share."
        first == "discount" -> "A discount cannot be more than that person's share."
        first == "payers" || first == "payers-sum" -> "Payer amounts must add up to the bill."
        first == "payer" -> "Who paid?"
        first == "split" -> "This split does not add up. Check the amounts."
        first == "too-big" -> "That amount is too large."
        else -> "Check the form and try again."
    }
}
