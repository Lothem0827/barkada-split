package day.tallyto.app.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TripArcFillTest {
    @Test
    fun settledOrOwedUsesGreenIdleAndActive() {
        assertFalse(tripArcOwe(0))
        assertFalse(tripArcOwe(19167))
        assertEquals(TripArcFillKind.Owed, tripArcFillKind(0, false))
        assertEquals(TripArcFillKind.Owed, tripArcFillKind(19167, false))
        assertEquals(TripArcFillKind.OwedActive, tripArcFillKind(0, true))
        assertEquals(TripArcFillKind.OwedActive, tripArcFillKind(19167, true))
    }

    @Test
    fun youOweUsesRedIdleAndActive() {
        assertTrue(tripArcOwe(-2050))
        assertEquals(TripArcFillKind.Owe, tripArcFillKind(-2050, false))
        assertEquals(TripArcFillKind.OweActive, tripArcFillKind(-2050, true))
    }

    @Test
    fun largerExpenseGetsLongerSweepWithinMinMax() {
        assertEquals(TripArcMinSweep, tripArcSweepDegrees(0, 100), 0.01f)
        assertEquals(TripArcMaxSweep, tripArcSweepDegrees(100, 100), 0.01f)
        val mid = tripArcSweepDegrees(50, 100)
        assertTrue(mid > TripArcMinSweep && mid < TripArcMaxSweep)
        assertEquals(TripArcMinSweep, tripArcSweepDegrees(0, 0), 0.01f)
        val sweeps = tripArcSweeps(listOf(10L, 100L, 40L))
        assertTrue(sweeps[1] > sweeps[2] && sweeps[2] > sweeps[0])
        assertTrue(sweeps.all { it in TripArcMinSweep..TripArcMaxSweep })
    }

    @Test
    fun firstTripStartsAtCenterThenSides() {
        val one = tripArcSegments(listOf(30f))
        assertEquals(90f, one[0].centerAngle, 0.01f)
        val three = tripArcSegments(listOf(30f, 24f, 24f))
        assertEquals(90f, three[0].centerAngle, 0.01f)
        assertTrue(three[1].centerAngle > three[0].centerAngle)
        assertTrue(three[2].centerAngle < three[0].centerAngle)
    }

    @Test
    fun roundCapsKeepVisibleGapBetweenNeighbors() {
        val segs = tripArcSegments(tripArcSweeps(listOf(1_604_199L, 0L, 608_575L)))
        val center = segs[0]
        val left = segs[1]
        val right = segs[2]
        val cap = tripArcCapDegrees()
        val leftGap = left.startAngle - (center.startAngle + center.sweep)
        val rightGap = center.startAngle - (right.startAngle + right.sweep)
        assertEquals(TripArcGap, leftGap, 0.05f)
        assertEquals(TripArcGap, rightGap, 0.05f)
        assertTrue(leftGap - 2f * cap >= TripArcVisibleGap - 0.05f)
        assertTrue(rightGap - 2f * cap >= TripArcVisibleGap - 0.05f)
        val five = tripArcSweeps(listOf(100L, 100L, 100L, 100L, 100L))
        val fiveSpan = five.sum() + TripArcGap * 4
        assertTrue(fiveSpan <= TripArcMaxSpan + 0.05f)
    }
}
