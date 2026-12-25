package day.tallyto.app.ui

import kotlin.math.max

const val TripArcMinSweep = 20f
const val TripArcMaxSweep = 46f
const val TripArcVisibleGap = 5f
const val TripArcMaxSpan = 168f
const val TripArcRadius = 156f
const val TripArcStroke = 36f

fun tripArcCapDegrees() =
    Math.toDegrees(((TripArcStroke / 2f) / TripArcRadius).toDouble()).toFloat()

val TripArcGap = TripArcVisibleGap + 2f * tripArcCapDegrees()

data class TripArcSegment(
    val tripIndex: Int,
    val startAngle: Float,
    val sweep: Float,
    val centerAngle: Float,
)

fun tripArcSweepDegrees(totalCents: Long, maxTotal: Long): Float {
    if (maxTotal <= 0L) return TripArcMinSweep
    val t = (totalCents.toFloat() / maxTotal.toFloat()).coerceIn(0f, 1f)
    return TripArcMinSweep + t * (TripArcMaxSweep - TripArcMinSweep)
}

fun tripArcSweeps(totals: List<Long>): List<Float> {
    if (totals.isEmpty()) return emptyList()
    val maxTotal = totals.max()
    val raw = totals.map { tripArcSweepDegrees(it, maxTotal) }
    val gaps = TripArcGap * max(0, raw.size - 1)
    val span = raw.sum() + gaps
    if (span <= TripArcMaxSpan) return raw
    val budget = (TripArcMaxSpan - gaps).coerceAtLeast(0f)
    val scale = if (raw.sum() == 0f) 0f else budget / raw.sum()
    val scaled = raw.map { it * scale }
    val floored = scaled.map { max(TripArcMinSweep, it) }
    return if (floored.sum() + gaps <= TripArcMaxSpan) floored else scaled
}

fun tripArcSegments(sweeps: List<Float>): List<TripArcSegment> {
    if (sweeps.isEmpty()) return emptyList()
    val placed = MutableList(sweeps.size) { TripArcSegment(it, 0f, sweeps[it], 90f) }
    placed[0] = segmentAt(0, 90f, sweeps[0])
    var leftEdge = 90f + sweeps[0] / 2f
    var rightEdge = 90f - sweeps[0] / 2f
    for (i in 1 until sweeps.size) {
        val sweep = sweeps[i]
        if (i % 2 == 1) {
            val center = leftEdge + TripArcGap + sweep / 2f
            placed[i] = segmentAt(i, center, sweep)
            leftEdge = center + sweep / 2f
        } else {
            val center = rightEdge - TripArcGap - sweep / 2f
            placed[i] = segmentAt(i, center, sweep)
            rightEdge = center - sweep / 2f
        }
    }
    return placed
}

private fun segmentAt(tripIndex: Int, centerAngle: Float, sweep: Float) = TripArcSegment(
    tripIndex = tripIndex,
    startAngle = centerAngle - sweep / 2f,
    sweep = sweep,
    centerAngle = centerAngle,
)

fun tripArcAngleHit(angle: Float, segment: TripArcSegment, pad: Float = 8f): Boolean {
    val a = ((angle % 360f) + 360f) % 360f
    val start = segment.startAngle - pad
    val end = segment.startAngle + segment.sweep + pad
    return a in start..end || a + 360f in start..end || a - 360f in start..end
}
