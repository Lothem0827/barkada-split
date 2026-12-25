package day.tallyto.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

data class TripArcItem(
    val id: String,
    val name: String,
    val netCents: Long,
    val totalCents: Long,
)

private const val SvgW = 370f
private const val SvgH = 185f
private const val ArcCx = 185f
private const val ArcCy = 8f
private const val ArcRadius = TripArcRadius
private const val ArcStroke = TripArcStroke

fun tripArcFill(netCents: Long, active: Boolean): Color = when (tripArcFillKind(netCents, active)) {
    TripArcFillKind.OweActive -> Red500
    TripArcFillKind.Owe -> Red100
    TripArcFillKind.OwedActive -> Green500
    TripArcFillKind.Owed -> Green100
}

@Composable
fun TripArc(
    trips: List<TripArcItem>,
    activeId: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val shown = trips.take(5)
    if (shown.isEmpty()) return
    val selectedIndex = shown.indexOfFirst { it.id == activeId }.let { if (it >= 0) it else 0 }
    val selected = shown[selectedIndex]
    val segments = tripArcSegments(tripArcSweeps(shown.map { it.totalCents }))
    val selectedSegment = segments.first { it.tripIndex == selectedIndex }
    val density = LocalDensity.current
    var labelSize by remember { mutableStateOf(IntSize.Zero) }
    BoxWithConstraints(modifier.fillMaxWidth().height(185.dp)) {
        val insetPx = with(density) { 16.dp.toPx() }
        val boxW = with(density) { maxWidth.toPx() }
        val boxH = with(density) { maxHeight.toPx() }
        val drawScale = min((boxW - insetPx * 2f) / SvgW, boxH / SvgH)
        val dx = (boxW - SvgW * drawScale) / 2f
        val dy = (boxH - SvgH * drawScale) / 2f
        Box(
            Modifier
                .fillMaxSize()
                .pointerInput(shown.map { it.id to it.totalCents }, selected.id, drawScale, dx, dy, segments) {
                    detectTapGestures { tap ->
                        val x = (tap.x - dx) / drawScale
                        val y = (tap.y - dy) / drawScale
                        val radius = hypot(x - ArcCx, y - ArcCy)
                        if (abs(radius - ArcRadius) > ArcStroke / 2f + 10f) return@detectTapGestures
                        var angle = Math.toDegrees(atan2((y - ArcCy).toDouble(), (x - ArcCx).toDouble())).toFloat()
                        if (angle < 0f) angle += 360f
                        val hit = segments.lastOrNull { tripArcAngleHit(angle, it) }
                        if (hit != null) onSelect(shown[hit.tripIndex].id)
                    }
                },
        ) {
            Canvas(Modifier.fillMaxSize()) {
                withTransform({
                    translate(dx, dy)
                    scale(drawScale, drawScale, Offset.Zero)
                }) {
                    val topLeft = Offset(ArcCx - ArcRadius, ArcCy - ArcRadius)
                    val arcSize = Size(ArcRadius * 2f, ArcRadius * 2f)
                    segments.forEach { segment ->
                        val trip = shown[segment.tripIndex]
                        drawArc(
                            color = tripArcFill(trip.netCents, trip.id == selected.id),
                            startAngle = segment.startAngle,
                            sweepAngle = segment.sweep,
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = ArcStroke, cap = StrokeCap.Round),
                        )
                    }
                }
            }
            val labelRad = Math.toRadians(selectedSegment.centerAngle.toDouble())
            val labelX = ArcCx + ArcRadius * cos(labelRad).toFloat()
            val labelY = ArcCy + ArcRadius * sin(labelRad).toFloat()
            Text(
                selected.name,
                style = CaptionStyle,
                color = LightText,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .onSizeChanged { labelSize = it }
                    .offset {
                        IntOffset(
                            (dx + labelX * drawScale).roundToInt() - labelSize.width / 2,
                            (dy + labelY * drawScale).roundToInt() - labelSize.height / 2,
                        )
                    }
                    .clip(RoundedCornerShape(FullRadius))
                    .background(FillInverse)
                    .padding(horizontal = 8.dp, vertical = 4.dp)
                    .semantics { contentDescription = selected.name },
            )
        }
    }
}
