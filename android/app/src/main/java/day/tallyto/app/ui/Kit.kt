package day.tallyto.app.ui

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Link
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import day.tallyto.app.domain.peso

@Composable
fun UserAvatar(initial: String, modifier: Modifier = Modifier) {
    Box(
        modifier
            .size(32.dp)
            .clip(RoundedCornerShape(AvatarRadius))
            .background(FillBrand),
        contentAlignment = Alignment.Center,
    ) {
        Text(initial.take(1).uppercase(), style = AvatarStyle.copy(fontFamily = Mint), color = White, textAlign = TextAlign.Center)
    }
}

@Composable
fun Badge(label: String, owe: Boolean = false) {
    Box(
        Modifier
            .clip(RoundedCornerShape(BadgeRadius))
            .background(if (owe) OweMuted else BrandMuted)
            .padding(horizontal = 8.dp, vertical = 4.dp),
    ) {
        Text(label, style = CaptionStyle, color = if (owe) ErrorText else BrandText)
    }
}

@Composable
fun SeeAllButton(label: String = "See all", onClick: () -> Unit) {
    Text(label, style = BodyStyle, color = Subtitle, modifier = Modifier.clickable(onClick = onClick))
}

@Composable
fun ChevronButton(onClick: () -> Unit = {}, fill: Color = FillNeutral) {
    Box(
        Modifier
            .size(24.dp)
            .clip(RoundedCornerShape(FullRadius))
            .background(fill)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = Gray400, modifier = Modifier.size(16.dp))
    }
}

@Composable
fun TripCodeBadge(code: String, header: Boolean = false) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(Icons.Default.Link, null, tint = if (header) FillInverse else Gray400, modifier = Modifier.size(16.dp))
        Text(code, style = CodeStyle, color = if (header) Heading else Subtitle)
    }
}

@Composable
fun IconButtonBox(icon: ImageVector, onClick: () -> Unit) {
    Box(
        Modifier
            .size(40.dp)
            .clip(RoundedCornerShape(IconBtnRadius))
            .background(White)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, null, tint = Gray700, modifier = Modifier.size(20.dp))
    }
}

@Composable
fun PillButton(label: String, brand: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null) {
    Row(
        modifier
            .clip(RoundedCornerShape(FullRadius))
            .background(if (brand) FillBrand else FillInverse)
            .clickable(onClick = onClick)
            .padding(horizontal = 24.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (icon != null) {
            Icon(icon, null, tint = White, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(label, style = ButtonStyle, color = White, maxLines = 1)
    }
}

@Composable
fun MeterBar(percent: Int, wide: Boolean = false) {
    Row(if (wide) Modifier.fillMaxWidth() else Modifier.width(84.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(
            Modifier
                .weight(percent.coerceIn(1, 99).toFloat().let { if (percent <= 0) 0.01f else it })
                .height(if (wide) 16.dp else 8.dp)
                .clip(RoundedCornerShape(if (wide) FullRadius else 6.dp))
                .background(MeterBrand),
        )
        Box(
            Modifier
                .weight((100 - percent).coerceIn(1, 99).toFloat())
                .height(if (wide) 16.dp else 8.dp)
                .clip(RoundedCornerShape(if (wide) FullRadius else 6.dp))
                .background(MeterTrack),
        )
    }
}

@Composable
fun TripCard(
    title: String,
    code: String,
    settledPercent: Int,
    balanceLabel: String,
    balanceCents: Long,
    totalCents: Long,
    onClick: () -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(CardRadius))
            .border(1.dp, CardStroke, RoundedCornerShape(CardRadius))
            .clickable(onClick = onClick)
            .padding(CardPad),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(title, style = TitleRowStyle, color = Heading)
                TripCodeBadge(code)
            }
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("$settledPercent% settled", style = MetaStyle, color = Subtitle)
                MeterBar(settledPercent)
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Column {
                Text(balanceLabel, style = MetaStyle, color = Subtitle)
                val signed = when {
                    balanceCents > 0 -> "+" + peso(balanceCents)
                    balanceCents < 0 -> "−" + peso(-balanceCents)
                    else -> peso(0)
                }
                Text(signed, style = AmountRowStyle, color = if (balanceCents < 0) ErrorText else BrandText)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("Total expense", style = MetaStyle, color = Subtitle)
                Text(peso(totalCents), style = AmountSummaryStyle, color = Heading)
            }
        }
    }
}

@Composable
fun ExpenseRow(
    title: String,
    subtitle: String,
    amount: Long,
    pending: Boolean,
    photoUrl: String? = null,
    onClick: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(CardRadius))
            .border(1.dp, CardStroke, RoundedCornerShape(CardRadius))
            .clickable(onClick = onClick)
            .padding(16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            ExpenseThumb(photoUrl, pending)
            Column {
                Text(title, style = TitleRowStyle, color = Heading, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(subtitle, style = MetaStyle, color = Subtitle, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Text(peso(amount), style = TitleRowStyle, color = Heading)
    }
}

@Composable
fun ExpenseThumb(photoUrl: String?, pending: Boolean = false, size: Int = 48) {
    val bitmap = remember(photoUrl) {
        val raw = photoUrl?.substringAfter("base64,", missingDelimiterValue = "") ?: ""
        if (raw.isEmpty()) null else try {
            val bytes = Base64.decode(raw, Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (_: Exception) {
            null
        }
    }
    Box(
        Modifier.size(size.dp).clip(RoundedCornerShape(16.dp)).background(FocusRing),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(bitmap.asImageBitmap(), null, Modifier.size(size.dp), contentScale = ContentScale.Crop)
        } else {
            Icon(Icons.Outlined.ReceiptLong, null, tint = if (pending) Orange500 else BrandText, modifier = Modifier.size(20.dp))
        }
    }
}

@Composable
fun NotificationRow(title: String, subtitle: String, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(CardRadius))
            .border(1.dp, CardStroke, RoundedCornerShape(CardRadius))
            .clickable(onClick = onClick)
            .padding(16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Notifications, null, tint = Orange500, modifier = Modifier.size(18.dp))
            Column {
                Text(title, style = TitleRowStyle, color = Heading)
                Text(subtitle, style = MetaStyle, color = Subtitle)
            }
        }
        ChevronButton(onClick, FillNeutral)
    }
}

@Composable
fun SectionHeader(title: String, onSeeAll: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, style = SectionStyle, color = Heading, modifier = Modifier.weight(1f))
        if (onSeeAll != null) SeeAllButton(onClick = onSeeAll)
    }
}

@Composable
fun FieldRow(label: String, value: String, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Gray50)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column {
            Text(label, style = if (value.isEmpty()) TitleRowStyle else MetaStyle, color = if (value.isEmpty()) Heading else Subtitle)
            if (value.isNotEmpty()) Text(value, style = TitleRowStyle, color = Heading)
        }
        ChevronButton(onClick)
    }
}

@Composable
fun ActionsDock(onJoin: () -> Unit, onCreate: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(Page).padding(ScreenPad),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        PillButton("Join with code", false, onJoin, Modifier.weight(1f), Icons.Default.QrCode2)
        PillButton("Add new trip", true, onCreate, Modifier.weight(1f), Icons.Default.Add)
    }
}

@Composable
fun QuickActionCard(
    kicker: String,
    title: String,
    subtitle: String,
    icon: ImageVector,
    iconTint: Color,
    onClick: () -> Unit,
    trailing: @Composable (() -> Unit)? = null,
) {
    Column(
        Modifier
            .width(324.dp)
            .clip(RoundedCornerShape(CardRadius))
            .border(1.dp, CardStroke, RoundedCornerShape(CardRadius))
            .clickable(onClick = onClick)
            .padding(CardPad),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, tint = iconTint, modifier = Modifier.size(18.dp))
                Text(kicker, style = TitleRowStyle, color = Subtitle)
            }
            trailing?.invoke()
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(title, style = TitleRowStyle, color = Heading)
                Text(subtitle, style = MetaStyle, color = Subtitle)
            }
            ChevronButton(onClick, FillNeutral)
        }
    }
}

@Composable
fun PageHeader(
    title: String,
    onBack: () -> Unit,
    trailing: @Composable (() -> Unit)? = null,
) {
    Row(
        Modifier.fillMaxWidth().padding(ScreenPad),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        IconButtonBox(Icons.AutoMirrored.Filled.ArrowBack, onBack)
        Text(title, style = HeadingStyle, color = Heading, textAlign = TextAlign.Center, modifier = Modifier.weight(1f))
        if (trailing != null) trailing() else Spacer(Modifier.size(40.dp))
    }
}

@Composable
fun FilterChip(label: String, on: Boolean, onClick: () -> Unit) {
    Text(
        label,
        style = BodyStyle,
        color = if (on) Heading else Subtitle,
        modifier = Modifier
            .clip(RoundedCornerShape(FullRadius))
            .background(if (on) Gray100 else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 8.dp),
    )
}

@Composable
fun TripBottomNav(tab: String, onTab: (String) -> Unit, onAdd: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(ScreenPad),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
    ) {
        Row(
            Modifier.clip(RoundedCornerShape(FullRadius)).background(White.copy(alpha = 0.92f)).border(1.dp, CardStroke, RoundedCornerShape(FullRadius)).padding(4.dp),
        ) {
            TripTab("Expense", Icons.Outlined.ReceiptLong, tab == "gastos") { onTab("gastos") }
            TripTab("Settle", Icons.Default.SwapHoriz, tab == "hatian") { onTab("hatian") }
            TripTab("Friends", Icons.Default.Groups, tab == "barkada") { onTab("barkada") }
        }
        Box(
            Modifier
                .clip(RoundedCornerShape(FullRadius))
                .background(FillBrand)
                .clickable(onClick = onAdd)
                .padding(horizontal = 28.dp, vertical = 20.dp),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Default.Add, null, tint = White, modifier = Modifier.size(24.dp))
        }
    }
}

@Composable
private fun TripTab(label: String, icon: ImageVector, on: Boolean, click: () -> Unit) {
    Column(
        Modifier
            .width(70.dp)
            .clip(RoundedCornerShape(FullRadius))
            .background(if (on) White else Color.Transparent)
            .clickable(onClick = click)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(icon, null, tint = if (on) BrandText else Subtitle, modifier = Modifier.size(16.dp))
        Text(label, style = TabLabelStyle, color = if (on) BrandText else Subtitle)
    }
}
