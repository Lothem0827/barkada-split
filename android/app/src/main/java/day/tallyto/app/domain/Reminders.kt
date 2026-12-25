package day.tallyto.app.domain

private val TONES = mapOf(
    "default" to listOf(
        "Hi {from}! Quick lang: {amt} pa yung share mo sa {trip} 🙌\n{num}\nSalamat!",
        "Hello {from}! Paalala lang, {amt} pa for {trip}. No rush (pero konti lang) 😄\n{num}",
        "{from}, {d} na 'to ha 👀 {amt} pa for {trip}. Medyo nagtatampo na si {to}.\n{num}",
        "{from}!! {d} na 😤 {amt} para sa {trip}. Si {to} nagbibilang na ng araw sa kalendaryo.\n{num}",
        "{from}, legend ka na 🏆 {d} na. {amt} pa rin para sa {trip}. Miss ka na ng pera ni {to} 🥲\n{num}",
    ),
    "conyo" to listOf(
        "Hey {from}! So like, your share for {trip} is {amt}. Just send it lang, okay? Thanks, bes! ✨\n{num}",
        "{from}, just a lil' reminder lang ha, {amt} pa for {trip}. Super chill, but like, please? 💅\n{num}",
        "Wait, {from}, it's been {d} na? Like, {amt} for {trip}. Not to be OA pero... 🙃\n{num}",
        "Okay {from}, I'm literally so shookt. {d} na. {amt}. Let's not make this awkward, k? 😬\n{num}",
        "{from}, bes, this is giving ghosting na. {d}. {amt} for {trip}. I can't even. 😩\n{num}",
    ),
    "tita" to listOf(
        "Hija/Hijo {from}, nakapag-merienda ka na ba? 😊 By the way, {amt} pa ang share mo sa {trip}. God bless!\n{num}",
        "{from}, anak, paalala lang ni Tita: {amt} for {trip}. Kumain ka na ba? 🙏\n{num}",
        "{from}, {d} na, anak. Hindi naman sa naniningil si Tita ha, pero {amt}. Pumayat ka yata? 🤔\n{num}",
        "Ay naku, {from}! {d} na. {amt} para sa {trip}. Ipagdadasal kita sa Simbang Gabi. 📿\n{num}",
        "{from}, nabanggit na kita sa family reunion. 🎄 {d}, {amt}. Love ka pa rin ni Tita, anak.\n{num}",
    ),
    "corporate" to listOf(
        "Hi {from}, hope this finds you well. Per our {trip} reconciliation, your outstanding balance is {amt}. Kindly remit at your convenience. Thanks!\n{num}",
        "Hi {from}, just circling back on the {amt} for {trip}. Kindly settle when you have the bandwidth. Best, Judith\n{num}",
        "Hi {from}, following up on my previous message re: {amt} ({d} outstanding). Kindly advise on ETA. 🙂\n{num}",
        "Dear {from}, this is a gentle escalation. {amt} for {trip} has been pending for {d}. Please action ASAP. CC: the GC (joke lang).\n{num}",
        "{from}, per my last 14 emails 🙂 {amt} for {trip}, {d} overdue. Let's take this offline. Regards, HR.\n{num}",
    ),
    "guilttrip" to listOf(
        "Hi {from} 🥺 {amt} lang naman for {trip}. Okay lang kahit mamaya... or bukas... basta 'wag mo kalimutan.\n{num}",
        "{from}, okay lang ako. Pancit canton lang ulam ko ngayong linggo. Pero yung {amt} for {trip}? 🥲\n{num}",
        "{from}, {d} na. Hindi ako galit. Nalulungkot lang. {amt}. 😔\n{num}",
        "{from}, muntik ko nang ibenta ang kidney ko para sa {trip}. Joke lang. Pero {amt} pa rin. 💔\n{num}",
        "{from}, {d}. Kinukwento na kita sa therapist ko. 👻 {amt} for {trip}. Mahal pa rin kita, pare.\n{num}",
    ),
)

const val TALI_NUDGE_SIGNATURE = "— Tali (Official Barkada Tagasingil)"

fun reminder(persona: String, level: Int, from: String, to: String, amt: String, trip: String, days: String, num: String): String {
    val tones = TONES[persona] ?: TONES.getValue("default")
    val body = tones[level.coerceIn(0, tones.lastIndex)]
        .replace("{from}", from)
        .replace("{to}", to)
        .replace("{amt}", amt)
        .replace("{trip}", trip)
        .replace("{d}", days)
        .replace("{num}", num)
    return if (body.contains(TALI_NUDGE_SIGNATURE)) body else "$body\n$TALI_NUDGE_SIGNATURE"
}

fun fakeNewsReminder(from: String, to: String, amt: String, trip: String) =
    "Fake news alert 🚨 $from, yung $amt kay $to for $trip? Hindi pa confirmed. Balik muna sa unpaid.\n$TALI_NUDGE_SIGNATURE"

fun homeMoodLine(owe: Long, owed: Long) = when {
    owe > 0 -> "Bayad muna tayo bago mag-seen zone!"
    owed > 0 -> "May mga kailangan pang singilin sa barkada!"
    else -> "Chill floating mode — walang utang!"
}
