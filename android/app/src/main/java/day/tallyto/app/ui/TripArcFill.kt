package day.tallyto.app.ui

enum class TripArcFillKind { Owed, Owe, OwedActive, OweActive }

fun tripArcOwe(netCents: Long) = netCents < 0

fun tripArcFillKind(netCents: Long, active: Boolean) = when {
    tripArcOwe(netCents) && active -> TripArcFillKind.OweActive
    tripArcOwe(netCents) -> TripArcFillKind.Owe
    active -> TripArcFillKind.OwedActive
    else -> TripArcFillKind.Owed
}
