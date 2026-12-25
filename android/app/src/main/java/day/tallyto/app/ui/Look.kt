package day.tallyto.app.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import day.tallyto.app.R

val Geist = FontFamily(
    Font(R.font.geist_regular, FontWeight.Normal),
    Font(R.font.geist_medium, FontWeight.Medium),
    Font(R.font.geist_semibold, FontWeight.SemiBold),
    Font(R.font.geist_bold, FontWeight.Bold),
)
val GeistMono = FontFamily(
    Font(R.font.geist_mono_regular, FontWeight.Normal),
    Font(R.font.geist_mono_medium, FontWeight.Medium),
    Font(R.font.geist_mono_semibold, FontWeight.SemiBold),
)
val Mint = FontFamily(
    Font(R.font.mint_grotesk_bold, FontWeight.Bold),
    Font(R.font.mint_grotesk_extrabold, FontWeight.ExtraBold),
)

val White = Color(0xFFFFFFFF)
val Gray50 = Color(0xFFF9FAFB)
val Gray100 = Color(0xFFF3F4F6)
val Gray200 = Color(0xFFE5E7EB)
val Gray300 = Color(0xFFD1D5DC)
val Gray400 = Color(0xFF99A1AF)
val Gray600 = Color(0xFF4A5565)
val Gray700 = Color(0xFF364153)
val Gray800 = Color(0xFF1F2937)
val Gray950 = Color(0xFF030712)
val Green500 = Color(0xFF00C951)
val Green600 = Color(0xFF00A63E)
val Green700 = Color(0xFF008236)
val Green100 = Color(0xFFDCFCE7)
val Red500 = Color(0xFFFB2C36)
val Red600 = Color(0xFFE7000B)
val Red100 = Color(0xFFFFE2E2)
val Lime100 = Color(0xFFECFCCA)
val Lime400 = Color(0xFF9AE600)
val Lime50 = Color(0xFFF7FEE7)
val Orange500 = Color(0xFFFF6900)
val Amber500 = Color(0xFFFE9A00)
val Sky500 = Color(0xFF00A6F4)

val Heading = Gray800
val Subtitle = Gray400
val BrandText = Green700
val ErrorText = Red600
val Page = White
val FillBrand = Green600
val FillInverse = Gray950
val BrandMuted = Lime100
val FillNeutral = Gray100
val CardStroke = Gray100
val OweMuted = Red100
val MeterBrand = Lime400
val MeterTrack = Gray200
val FillSubtle = Gray50
val FocusRing = Lime50
val FocusStroke = Lime400
val LightText = Gray50

val ScreenPad = 16.dp
val CardPad = 24.dp
val CardRadius = 32.dp
val BadgeRadius = 8.dp
val AvatarRadius = 8.dp
val IconBtnRadius = 16.dp
val FullRadius = 999.dp

val BodyStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 21.sp)
val HeadingStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 18.sp, lineHeight = 27.sp)
val CaptionStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 16.5.sp)
val AmountStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 48.sp, lineHeight = 48.sp, letterSpacing = (-1.2).sp)
val SectionStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 18.sp, lineHeight = 27.sp)
val TitleRowStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 24.sp)
val MetaStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 16.5.sp)
val ButtonStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 24.sp)
val AmountRowStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 27.sp)
val AmountSummaryStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 20.sp, lineHeight = 28.sp)
val CodeStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.5.sp, letterSpacing = 1.2.sp)
val MetricStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Medium, fontSize = 24.sp, lineHeight = 32.sp)
val TabLabelStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.SemiBold, fontSize = 9.sp, lineHeight = 14.sp)
val AvatarStyle = TextStyle(fontFamily = Mint, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
val FieldLabelStyle = TextStyle(fontFamily = Geist, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 24.sp)
