package day.tallyto.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.outlined.FormatListBulleted
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import day.tallyto.app.R
import day.tallyto.app.TallyViewModel
import day.tallyto.app.data.OnboardDraft
import day.tallyto.app.domain.Expense
import day.tallyto.app.domain.ExpenseDraft
import day.tallyto.app.domain.HomeIds
import day.tallyto.app.domain.ItemDraft
import day.tallyto.app.domain.PayerDraft
import day.tallyto.app.domain.TreatDraft
import day.tallyto.app.domain.Trip
import day.tallyto.app.domain.activeMembers
import day.tallyto.app.domain.activeTrip
import day.tallyto.app.domain.balances
import day.tallyto.app.domain.canConfirmTransfer
import day.tallyto.app.domain.canCopyTransfer
import day.tallyto.app.domain.canMarkTransferSent
import day.tallyto.app.domain.canNudgeTransfer
import day.tallyto.app.domain.cycleWrappedRoast
import day.tallyto.app.domain.daysOwed
import day.tallyto.app.domain.getHeroCommentary
import day.tallyto.app.domain.getWrappedVerdict
import day.tallyto.app.domain.homeAttention
import day.tallyto.app.domain.homeSeat
import day.tallyto.app.domain.initial
import day.tallyto.app.domain.inviteUrl
import day.tallyto.app.domain.isSettledTrip
import day.tallyto.app.domain.isTreasurer
import day.tallyto.app.domain.latestTrips
import day.tallyto.app.domain.lvl
import day.tallyto.app.domain.memberName
import day.tallyto.app.domain.newExpenseDraft
import day.tallyto.app.domain.parseJoinCodeFromInput
import day.tallyto.app.domain.parsePeso
import day.tallyto.app.domain.payersOf
import day.tallyto.app.domain.peso
import day.tallyto.app.domain.reminder
import day.tallyto.app.domain.seatStatus
import day.tallyto.app.domain.sharesOf
import day.tallyto.app.domain.totalOf
import day.tallyto.app.domain.transfers
import day.tallyto.app.domain.tripCardModel
import day.tallyto.app.domain.wrappedShareText
import day.tallyto.app.domain.wrappedStats
import kotlinx.coroutines.launch
import java.util.Calendar

@Composable
fun TallyApp(vm: TallyViewModel, hydrated: Boolean) {
    val state by vm.state.collectAsState()
    val toast by vm.toast.collectAsState()
    val snack = remember { SnackbarHostState() }
    val nav = rememberNavController()
    LaunchedEffect(toast) {
        if (toast.startsWith("join:")) {
            nav.navigate("join/${toast.removePrefix("join:")}")
            vm.show("")
        } else if (toast.isNotEmpty() && toast != "auth") {
            snack.showSnackbar(toast)
            vm.show("")
        }
    }
    MaterialTheme {
        Scaffold(snackbarHost = { SnackbarHost(snack) }, containerColor = Page) { pad ->
            Box(Modifier.fillMaxSize().padding(pad).background(Page)) {
                if (!hydrated) {
                    Text("Tally", style = HeadingStyle, modifier = Modifier.align(Alignment.Center))
                } else {
                    NavHost(nav, startDestination = if (!state.onboarded) "onboarding" else "home") {
                        composable("onboarding") { OnboardingScreen(vm) { nav.navigate("home") { popUpTo(0) } } }
                        composable("home") {
                            HomeScreen(
                                vm,
                                onTrips = { nav.navigate("trips") },
                                onNotes = { nav.navigate("notifications") },
                                onProfile = { nav.navigate("profile") },
                                onCreate = { nav.navigate("create") },
                                onJoin = { nav.navigate("join") },
                                onTrip = { id ->
                                    vm.store.openTrip(id)
                                    nav.navigate("trip/$id")
                                },
                            )
                        }
                        composable("trips") { TripsScreen(vm, onBack = { nav.popBackStack() }, onTrip = { id -> vm.store.openTrip(id); nav.navigate("trip/$id") }, onCreate = { nav.navigate("create") }, onJoin = { nav.navigate("join") }) }
                        composable("notifications") { NotificationsScreen(vm, onBack = { nav.popBackStack() }, onTrip = { id, tab -> vm.store.openTrip(id, tab); nav.navigate("trip/$id") }, onJoin = { nav.navigate("join") }, onCreate = { nav.navigate("create") }) }
                        composable("profile") { ProfileScreen(vm) { nav.popBackStack() } }
                        composable("create") { CreateScreen(vm) { id -> if (id != null) nav.navigate("trip/$id") { popUpTo("home") } else nav.popBackStack() } }
                        composable("join") { JoinScreen(vm, null) { id -> if (id != null) nav.navigate("trip/$id") { popUpTo("home") } else nav.popBackStack() } }
                        composable("join/{code}", arguments = listOf(navArgument("code") { type = NavType.StringType })) {
                            JoinScreen(vm, it.arguments?.getString("code")) { id -> if (id != null) nav.navigate("trip/$id") { popUpTo("home") } else nav.popBackStack() }
                        }
                        composable("trip/{id}", arguments = listOf(navArgument("id") { type = NavType.StringType })) { entry ->
                            val id = entry.arguments?.getString("id").orEmpty()
                            LaunchedEffect(id) { vm.store.openTrip(id) }
                            TripScreen(vm, onBack = { vm.store.goHome(); nav.popBackStack() }, onAdd = { nav.navigate("add") }, onExpense = { nav.navigate("expense/$it") }, onSettings = { nav.navigate("settings") }, onInvite = { nav.navigate("invite") }, onWrapped = { nav.navigate("wrapped") }, onSearch = { nav.navigate("search") }, onPending = { nav.navigate("pending") }, onSeeAll = { nav.navigate("seeall") })
                        }
                        composable("add") { AddExpenseScreen(vm, null) { nav.popBackStack() } }
                        composable("expense/{eid}", arguments = listOf(navArgument("eid") { type = NavType.StringType })) {
                            ExpenseSummaryScreen(vm, it.arguments?.getString("eid").orEmpty(), onBack = { nav.popBackStack() }, onEdit = { nav.navigate("edit/${it}") })
                        }
                        composable("edit/{eid}", arguments = listOf(navArgument("eid") { type = NavType.StringType })) {
                            AddExpenseScreen(vm, it.arguments?.getString("eid")) { nav.popBackStack() }
                        }
                        composable("settings") { SettingsScreen(vm) { nav.popBackStack() } }
                        composable("invite") { InviteScreen(vm) { nav.popBackStack() } }
                        composable("wrapped") { WrappedScreen(vm) { nav.popBackStack() } }
                        composable("search") { SearchScreen(vm, onBack = { nav.popBackStack() }, onExpense = { nav.navigate("expense/$it") }) }
                        composable("pending") { PendingScreen(vm, onBack = { nav.popBackStack() }, onExpense = { nav.navigate("expense/$it") }) }
                        composable("seeall") { SeeAllExpensesScreen(vm, onBack = { nav.popBackStack() }, onExpense = { nav.navigate("expense/$it") }, onSearch = { nav.navigate("search") }) }
                    }
                }
            }
        }
    }
}

@Composable
private fun greetingWord(): String {
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    return when {
        hour < 12 -> "Good morning,"
        hour < 18 -> "Good afternoon,"
        else -> "Good evening,"
    }
}

private fun methodCopy(method: String) = when (method) {
    "item" -> "By item"
    "custom" -> "Custom"
    "exclude" -> "Exclude"
    "libre" -> "Treat"
    else -> "Even split"
}

private fun draftAmountLabel(raw: String): String {
    val cents = parsePeso(raw.ifEmpty { "0" }) ?: 0L
    return peso(cents)
}

@Composable
private fun OnboardingScreen(vm: TallyViewModel, done: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var gcash by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().padding(ScreenPad).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Spacer(Modifier.height(48.dp))
        Image(painterResource(R.drawable.tally_empty_mascot), null, Modifier.height(220.dp), contentScale = ContentScale.Fit)
        Text("Tally", style = MetricStyle, color = Heading)
        Text("Split the bill. Stay friends.", style = BodyStyle, color = Subtitle, textAlign = TextAlign.Center)
        LabeledField("Your name", name) { name = it }
        LabeledField("GCash number", gcash) { gcash = it }
        PillButton("Start", true, onClick = {
            vm.store.saveProfile(OnboardDraft(name, gcash))
            vm.store.finishOnboarding()
            done()
        }, modifier = Modifier.fillMaxWidth())
        PillButton("Explore demo", false, onClick = {
            vm.store.loadDemo(OnboardDraft(name.ifEmpty { "Carl" }, gcash))
            done()
        }, modifier = Modifier.fillMaxWidth())
    }
}

@Composable
private fun HomeScreen(
    vm: TallyViewModel,
    onTrips: () -> Unit,
    onNotes: () -> Unit,
    onProfile: () -> Unit,
    onCreate: () -> Unit,
    onJoin: () -> Unit,
    onTrip: (String) -> Unit,
) {
    val state by vm.state.collectAsState()
    val ids = HomeIds(state.authUid, state.profile.name, state.`as`)
    val trips = latestTrips(state.lakads.filter { it.id !in state.hiddenTripIds })
    val attention = homeAttention(trips, ids)
    var selectedId by remember { mutableStateOf("") }
    val selected = trips.find { it.id == selectedId } ?: trips.firstOrNull()
    val selectedSeat = selected?.let { homeSeat(it, ids) }
    val net = if (selected != null && selectedSeat != null) balances(selected)[selectedSeat.id] ?: 0 else 0
    val settledPct = selected?.let { tripCardModel(it, ids).settledPercent } ?: 0
    val arcTrips = trips.take(5).map { trip ->
        val seat = homeSeat(trip, ids)
        TripArcItem(
            trip.id,
            trip.name,
            if (seat != null) balances(trip)[seat.id] ?: 0 else 0,
            wrappedStats(trip).total,
        )
    }
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 104.dp)) {
            Row(Modifier.fillMaxWidth().padding(ScreenPad), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable(onClick = onProfile)) {
                    UserAvatar(initial(state.profile.name.ifEmpty { "T" }))
                    Column {
                        Text(greetingWord(), style = BodyStyle, color = Subtitle)
                        Text(state.profile.name.ifEmpty { "Tally" }, style = HeadingStyle, color = Heading)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    IconButtonBox(Icons.Default.Notifications, onNotes)
                    IconButtonBox(Icons.Outlined.FormatListBulleted, onTrips)
                }
            }
            if (trips.isEmpty()) {
                Column(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 48.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Image(painterResource(R.drawable.tally_empty_mascot), null, Modifier.height(276.dp), contentScale = ContentScale.Fit)
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("No Trips", style = MetricStyle, color = Heading, textAlign = TextAlign.Center)
                        Text("Start a trip to split bills,\nor join with a code.", style = HeadingStyle, color = Subtitle, textAlign = TextAlign.Center)
                    }
                }
            } else {
                Column(
                    Modifier.fillMaxWidth().background(Brush.radialGradient(listOf(Lime50, White))).padding(vertical = 32.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(24.dp)) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                when {
                                    net < 0 -> "You owed in"
                                    net > 0 -> "You’re owed in"
                                    else -> "You’re settled in"
                                },
                                style = MetricStyle,
                                color = Subtitle,
                            )
                            Row(
                                Modifier.clickable { selected?.let { onTrip(it.id) } },
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(Icons.Outlined.ReceiptLong, null, tint = if (net < 0) ErrorText else BrandText, modifier = Modifier.size(16.dp))
                                Text(selected?.name ?: "", style = MetricStyle, color = Heading)
                                Icon(Icons.Default.KeyboardArrowDown, null, tint = Subtitle, modifier = Modifier.size(16.dp))
                            }
                        }
                        if (net != 0L) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
                                Text("a total of", style = MetricStyle, color = Subtitle)
                                Text(
                                    (if (net > 0) "+" else "−") + peso(kotlin.math.abs(net)),
                                    style = AmountStyle,
                                    color = if (net < 0) ErrorText else BrandText,
                                )
                                Badge("$settledPct% settled", owe = net < 0)
                            }
                        }
                    }
                    TripArc(
                        trips = arcTrips,
                        activeId = selected?.id ?: "",
                        onSelect = { selectedId = it },
                        modifier = Modifier.offset(y = (-86).dp),
                    )
                }
                Column(Modifier.padding(ScreenPad).offset(y = (-86).dp), verticalArrangement = Arrangement.spacedBy(32.dp)) {
                    if (attention.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            SectionHeader("Quick Actions", onNotes)
                            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                attention.take(4).forEach { item ->
                                    val kicker = when (item.kind) {
                                        "nudge" -> "Nudge"
                                        "confirm" -> "Confirm"
                                        else -> "Review"
                                    }
                                    val title = when (item.kind) {
                                        "nudge" -> "Collect ${peso(item.amount ?: 0)}"
                                        "confirm" -> "Confirm ${peso(item.amount ?: 0)}"
                                        else -> "${item.count} pending expenses"
                                    }
                                    QuickActionCard(kicker, title, item.tripName, Icons.Default.Notifications, if (item.kind == "nudge") Orange500 else FillBrand, { onTrip(item.tripId) })
                                }
                            }
                        }
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        SectionHeader("Latest Trips", onTrips)
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            trips.take(3).forEach { trip ->
                                val card = tripCardModel(trip, ids)
                                val seat = homeSeat(trip, ids)
                                val tripNet = if (seat != null) balances(trip)[seat.id] ?: 0 else 0
                                TripCard(card.title, card.joinCode, card.settledPercent, if (tripNet < 0) "You owed" else card.balanceLabel, tripNet, card.totalCents) { onTrip(trip.id) }
                            }
                        }
                    }
                }
            }
        }
        Box(Modifier.align(Alignment.BottomCenter)) { ActionsDock(onJoin, onCreate) }
    }
}

@Composable
private fun TripsScreen(vm: TallyViewModel, onBack: () -> Unit, onTrip: (String) -> Unit, onCreate: () -> Unit, onJoin: () -> Unit) {
    val state by vm.state.collectAsState()
    val ids = HomeIds(state.authUid, state.profile.name, state.`as`)
    var filter by remember { mutableStateOf("all") }
    var query by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf(false) }
    val trips = latestTrips(state.lakads).filter {
        val matches = query.isBlank() || it.name.contains(query, true) || it.joinCode.contains(query, true)
        matches && when (filter) {
            "settled" -> isSettledTrip(it)
            else -> true
        }
    }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Your Trips", onBack) { IconButtonBox(Icons.Default.Search) { searching = !searching } }
        if (searching) LabeledField("Search trips", query) { query = it }
        Row(Modifier.padding(horizontal = ScreenPad).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            FilterChip("All", filter == "all") { filter = "all" }
            FilterChip("Settled", filter == "settled") { filter = "settled" }
            Spacer(Modifier.weight(1f))
            Text("More filter", style = BodyStyle, color = Subtitle)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            trips.forEach { trip ->
                val card = tripCardModel(trip, ids)
                val seat = homeSeat(trip, ids)
                val net = if (seat != null) balances(trip)[seat.id] ?: 0 else 0
                TripCard(card.title, card.joinCode, card.settledPercent, if (net < 0) "You owed" else card.balanceLabel, net, card.totalCents) { onTrip(trip.id) }
            }
        }
        ActionsDock(onJoin, onCreate)
    }
}

@Composable
private fun NotificationsScreen(vm: TallyViewModel, onBack: () -> Unit, onTrip: (String, String) -> Unit, onJoin: () -> Unit, onCreate: () -> Unit) {
    val state by vm.state.collectAsState()
    val ids = HomeIds(state.authUid, state.profile.name, state.`as`)
    val items = homeAttention(state.lakads.filter { it.id !in state.hiddenTripIds }, ids)
    var filter by remember { mutableStateOf(if (items.any { it.kind == "nudge" }) "nudge" else "review") }
    var query by remember { mutableStateOf("") }
    var searching by remember { mutableStateOf(false) }
    val shown = items.filter {
        val matches = query.isBlank() || it.tripName.contains(query, true)
        matches && when (filter) {
            "review" -> it.kind == "review" || it.kind == "confirm"
            else -> it.kind == "nudge"
        }
    }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Notifications", onBack) { IconButtonBox(Icons.Default.Search) { searching = !searching } }
        if (searching) LabeledField("Search notifications", query) { query = it }
        Row(Modifier.padding(horizontal = ScreenPad).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            FilterChip("Nudge", filter == "nudge") { filter = "nudge" }
            FilterChip("Review", filter == "review") { filter = "review" }
            Spacer(Modifier.weight(1f))
            Text("More filter", style = BodyStyle, color = Subtitle)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (shown.isEmpty()) Text("You're all caught up.", style = BodyStyle, color = Subtitle)
            shown.forEach { item ->
                val title = when (item.kind) {
                    "nudge" -> "Collect ${peso(item.amount ?: 0)}"
                    "confirm" -> "Confirm ${peso(item.amount ?: 0)}"
                    else -> "${item.count} expenses to review"
                }
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(CardRadius)).border(1.dp, CardStroke, RoundedCornerShape(CardRadius)).clickable { onTrip(item.tripId, item.tab) }.padding(CardPad),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(title, style = TitleRowStyle, color = Heading)
                        Text(item.tripName, style = MetaStyle, color = Subtitle)
                    }
                    Badge(if (item.kind == "nudge") "Nudge" else "Review")
                }
            }
        }
        ActionsDock(onJoin, onCreate)
    }
}

@Composable
private fun ProfileScreen(vm: TallyViewModel, onBack: () -> Unit) {
    val state by vm.state.collectAsState()
    var name by remember { mutableStateOf(state.profile.name) }
    var gcash by remember { mutableStateOf(state.profile.gcash) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize()) {
        PageHeader("Profile", onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            UserAvatar(initial(name.ifEmpty { "T" }))
            LabeledField("Name", name) { name = it }
            LabeledField("GCash", gcash) { gcash = it }
            PillButton("Save", true, onClick = { vm.show(vm.store.saveProfile(OnboardDraft(name, gcash, state.profile.avatar, state.persona, state.profile.bankNote)).message) }, modifier = Modifier.fillMaxWidth())
            PillButton("Link Google", true, onClick = { scope.launch { vm.linkGoogle() } }, modifier = Modifier.fillMaxWidth())
            PillButton("Sign in with Google", false, onClick = { scope.launch { vm.signInGoogle() } }, modifier = Modifier.fillMaxWidth())
            PillButton("Restore cloud trips", false, onClick = { scope.launch { vm.restoreGoogle() } }, modifier = Modifier.fillMaxWidth())
            if (state.showTestTools) {
                PillButton("Reset demo", false, onClick = { vm.show(vm.store.resetDemo().message) }, modifier = Modifier.fillMaxWidth())
            }
            PillButton("Replay onboarding", false, onClick = { vm.store.replayOnboarding(); onBack() }, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun CreateScreen(vm: TallyViewModel, done: (String?) -> Unit) {
    val state by vm.state.collectAsState()
    var name by remember { mutableStateOf("") }
    var friends by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Add new trip", { done(null) })
        Column(Modifier.padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            LabeledField("Trip name", name) { name = it }
            LabeledField("Friends, comma separated", friends) { friends = it }
            PillButton("Create trip", true, onClick = {
                val result = vm.store.startLakad(name, friends.split(",", ";").map { it.trim() }.filter { it.isNotEmpty() }, true, 0, OnboardDraft(state.profile.name, state.profile.gcash, state.profile.avatar, state.persona))
                vm.show(result.message)
                done(result.tripId)
            }, modifier = Modifier.fillMaxWidth(), icon = Icons.Default.Add)
        }
    }
}

@Composable
private fun JoinScreen(vm: TallyViewModel, initial: String?, done: (String?) -> Unit) {
    val state by vm.state.collectAsState()
    val preview by vm.joinPreview.collectAsState()
    var code by remember { mutableStateOf(initial.orEmpty()) }
    var pin by remember { mutableStateOf("") }
    var gcash by remember { mutableStateOf(state.profile.gcash) }
    var name by remember { mutableStateOf(state.profile.name) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(initial) {
        val parsed = initial?.let { parseJoinCodeFromInput(it) ?: it }
        if (!parsed.isNullOrEmpty()) {
            code = parsed
            vm.lookupJoin(parsed)
        }
    }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Join with code", { done(null) })
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            LabeledField("Join code or link", code) { code = it }
            PillButton("Look up", false, onClick = {
                val parsed = parseJoinCodeFromInput(code)
                if (parsed == null) vm.show("Enter a join code like SIAR-26")
                else scope.launch { vm.lookupJoin(parsed) }
            }, modifier = Modifier.fillMaxWidth())
            preview?.let { trip ->
                Text(trip.name, style = HeadingStyle, color = Heading)
                TripCodeBadge(trip.joinCode, header = true)
                LabeledField("Your name", name) { name = it }
                LabeledField("GCash", gcash) { gcash = it }
                LabeledField("PIN or GCash last 4", pin) { pin = it }
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    trip.members.filter { it.leftAt == null }.forEach { member ->
                        val status = seatStatus(member, state.authUid)
                        Row(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Gray50).clickable {
                                scope.launch {
                                    val local = vm.store.snapshot().lakads.find { it.id == trip.id }
                                        ?: Trip(trip.id, trip.joinCode, trip.name, trip.treasurer, trip.gcash, trip.open, members = trip.members)
                                    if (vm.claimSeat(local, member.id, name.ifEmpty { member.name }, gcash, pin)) done(trip.id)
                                }
                            }.padding(16.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(member.name, style = TitleRowStyle, color = Heading)
                            Text(status, style = MetaStyle, color = Subtitle)
                        }
                    }
                }
                if (trip.open) {
                    PillButton("I'm not on the list", true, onClick = {
                        scope.launch {
                            val local = vm.store.snapshot().lakads.find { it.id == trip.id }
                                ?: Trip(trip.id, trip.joinCode, trip.name, trip.treasurer, trip.gcash, trip.open, members = trip.members)
                            if (vm.claimSeat(local, "new", name, gcash, pin)) done(trip.id)
                        }
                    }, modifier = Modifier.fillMaxWidth())
                }
            }
            PillButton("Import trip code", false, onClick = {
                val result = vm.store.joinLakad(code, "new", OnboardDraft(name, gcash))
                vm.show(result.message)
                done(result.tripId)
            }, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun TripScreen(
    vm: TallyViewModel,
    onBack: () -> Unit,
    onAdd: () -> Unit,
    onExpense: (String) -> Unit,
    onSettings: () -> Unit,
    onInvite: () -> Unit,
    onWrapped: () -> Unit,
    onSearch: () -> Unit,
    onPending: () -> Unit,
    onSeeAll: () -> Unit,
) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    var tab by remember { mutableStateOf(if (state.tab in setOf("gastos", "hatian", "barkada")) state.tab else "gastos") }
    val net = balances(trip)[state.`as`] ?: 0
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(ScreenPad), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            IconButtonBox(Icons.Default.Home, onBack)
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(trip.name, style = HeadingStyle, color = Heading)
                TripCodeBadge(trip.joinCode, header = true)
            }
            IconButtonBox(Icons.Default.Settings, onSettings)
        }
        Box(Modifier.weight(1f)) {
            when (tab) {
                "hatian" -> SettleTab(vm, trip)
                "barkada" -> FriendsTab(vm, trip, onInvite)
                else -> ExpensesTab(vm, trip, net, onExpense, onSearch, onPending, onSeeAll, onInvite, onWrapped, { tab = "hatian"; vm.store.setTab("hatian") })
            }
        }
        TripBottomNav(tab, { tab = it; vm.store.setTab(it) }, onAdd)
    }
}

@Composable
private fun ExpensesTab(
    vm: TallyViewModel,
    trip: Trip,
    net: Long,
    onExpense: (String) -> Unit,
    onSearch: () -> Unit,
    onPending: () -> Unit,
    onSeeAll: () -> Unit,
    onInvite: () -> Unit,
    onWrapped: () -> Unit,
    onSettle: () -> Unit,
) {
    val state by vm.state.collectAsState()
    var mode by remember { mutableStateOf("all") }
    val pending = trip.expenses.filter { it.status == "pending" || it.pendingEdit != null }
    val approved = trip.expenses.filter { it.status == "approved" }
    val members = activeMembers(trip)
    val nets = balances(trip)
    val settledMembers = members.count { (nets[it.id] ?: 0) == 0L }
    val settledPct = if (members.isEmpty()) 0 else Math.round(settledMembers * 100.0 / members.size).toInt()
    val total = approved.sumOf { totalOf(it) }
    val shown = approved.filter { expense ->
        val paid = payersOf(expense).find { it.id == state.`as` }?.amount ?: 0L
        val share = sharesOf(trip, expense)[state.`as`] ?: 0L
        when (mode) {
            "owed" -> paid - share > 0
            "owes" -> paid - share < 0
            else -> true
        }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.clickable {
                mode = when (mode) {
                    "all" -> "owed"
                    "owed" -> "owes"
                    else -> "all"
                }
            }) {
                Text(
                    when (mode) {
                        "owed" -> "You’re owed"
                        "owes" -> "You owed"
                        else -> "Total approved expense"
                    },
                    style = SectionStyle,
                    color = Heading,
                )
                Icon(Icons.Default.KeyboardArrowDown, null, tint = Subtitle, modifier = Modifier.size(16.dp))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
                val hero = if (mode == "all") total else kotlin.math.abs(net)
                Text((if (mode != "all" && net > 0) "+" else if (mode != "all" && net < 0) "−" else "") + peso(hero), style = AmountStyle, color = if (mode != "all" && net < 0) ErrorText else if (mode != "all") BrandText else Heading)
                Column(horizontalAlignment = Alignment.End) {
                    Text(if (mode == "all") (if (net >= 0) "You’re owed" else "You owed") else "Total expense", style = MetaStyle, color = Subtitle)
                    Text(if (mode == "all") ((if (net > 0) "+" else if (net < 0) "−" else "") + peso(kotlin.math.abs(net))) else peso(total), style = AmountRowStyle, color = if (mode == "all" && net < 0) ErrorText else Heading)
                }
            }
            MeterBar(settledPct, wide = true)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("$settledPct% settled", style = BodyStyle, color = Heading)
                Text("$settledMembers of ${members.size} settled", style = BodyStyle, color = Subtitle)
            }
            Text(if (net > 0) "Remind group" else "Settle balance", style = ButtonStyle, color = BrandText, modifier = Modifier.align(Alignment.CenterHorizontally).clickable(onClick = onSettle).padding(12.dp))
        }
        Column(Modifier.padding(horizontal = ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                SectionHeader("Quick Actions", onPending)
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (pending.isNotEmpty()) {
                        QuickActionCard("Approval", "${pending.size} pending expenses\nfrom the group", "Review this expense now", Icons.Default.CheckCircle, FillBrand, onPending)
                    }
                    val waiting = members.count { it.claimedByUid.isNullOrEmpty() && it.id != trip.treasurer }
                    QuickActionCard("Invite", if (waiting > 0) "$waiting in the group\nhaven't joined yet" else "Invite Barkada", trip.joinCode, Icons.Default.Notifications, Amber500, onInvite, trailing = { TripCodeBadge(trip.joinCode) })
                }
            }
            if (mode != "all") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    pending.forEach { expense ->
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            ExpenseRow(expense.title, "${memberName(trip, expense.payer)} paid • ${methodCopy(expense.method)}", totalOf(expense), true, expense.photoUrl) { onExpense(expense.id) }
                            if (isTreasurer(state, trip) && expense.status == "pending") {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    PillButton("Reject", false, { vm.show(vm.store.rejectExpense(expense.id, "Please revise").message) }, Modifier.weight(1f))
                                    PillButton("Approve", true, { vm.show(vm.store.approveExpense(expense.id).message) }, Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("All Expenses (${approved.size})", style = SectionStyle, color = Heading)
                    SeeAllButton(onClick = onSeeAll)
                }
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    shown.forEach { expense ->
                        ExpenseRow(expense.title, "${memberName(trip, expense.payer)} paid • ${methodCopy(expense.method)}", totalOf(expense), false, expense.photoUrl) { onExpense(expense.id) }
                    }
                }
            }
            if (trip.expenses.isNotEmpty()) PillButton("Trip Wrapped", true, onWrapped, Modifier.fillMaxWidth())
            Text(getHeroCommentary(trip, state.`as`, "gastos", vm.now()).second.first(), style = BodyStyle, color = Subtitle)
            SeeAllButton("Search", onSearch)
        }
    }
}

@Composable
private fun SettleTab(vm: TallyViewModel, trip: Trip) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current
    val rows = transfers(trip)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(if (rows.isEmpty()) "All square!" else "To settle up", style = HeadingStyle, color = Heading)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            rows.forEach { row ->
                val sent = trip.payments.find { it.from == row.from && it.to == row.to && it.status == "sent" }
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(CardRadius)).border(1.dp, CardStroke, RoundedCornerShape(CardRadius)).padding(CardPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${memberName(trip, row.from)} → ${memberName(trip, row.to)}", style = TitleRowStyle, color = Heading)
                    Text(peso(row.pay), style = AmountRowStyle, color = Heading)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                        if (canCopyTransfer(state.`as`, trip.treasurer, row.from, row.to)) {
                            PillButton("Copy #", false, {
                                copy(context, trip.members.find { it.id == row.to }?.gcash ?: trip.gcash)
                                vm.show("Copied GCash")
                            })
                            PillButton("Copy ₱", false, {
                                copy(context, peso(row.pay).removePrefix("₱"))
                                vm.show("Copied amount")
                            })
                        }
                        if (sent == null && canMarkTransferSent(state.`as`, trip.treasurer, row.from, row.to)) {
                            PillButton("Mark as paid", true, { vm.show(vm.store.markPaid(row.from, row.to, row.pay).message) })
                        }
                        if (sent != null && canConfirmTransfer(state.`as`, trip.treasurer, row.from, row.to)) {
                            PillButton("Confirm received", true, { vm.show(vm.store.confirmPayment(sent.id).message) })
                        }
                        if (canNudgeTransfer(state.`as`, trip.treasurer, row.from, row.to)) {
                            PillButton("Nudge", false, {
                                val days = daysOwed(trip, row.from, vm.now())
                                val msg = reminder(state.persona, lvl(days), memberName(trip, row.from), memberName(trip, row.to), peso(row.pay), trip.name, "$days days", trip.members.find { it.id == row.to }?.gcash ?: "")
                                vm.show(vm.store.sendNudge(row.from, row.to, row.pay, state.persona, msg).message)
                            })
                        }
                    }
                }
            }
        }
        trip.payments.filter { it.status == "sent" }.forEach { payment ->
            Text("${memberName(trip, payment.from)} sent ${peso(payment.amount)} to ${memberName(trip, payment.to)}", style = BodyStyle, color = Subtitle)
            PillButton("Undo", false, { vm.show(vm.store.undoPayment(payment.id).message) })
        }
    }
}

@Composable
private fun FriendsTab(vm: TallyViewModel, trip: Trip, onInvite: () -> Unit) {
    val state by vm.state.collectAsState()
    var name by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        PillButton("Invite Barkada", true, onInvite, Modifier.fillMaxWidth())
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            activeMembers(trip).forEach { member ->
                val net = balances(trip)[member.id] ?: 0
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Gray50).padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        UserAvatar(initial(member.name))
                        Column {
                            Text(member.name + if (member.id == trip.treasurer) " · Treasurer" else "", style = TitleRowStyle, color = Heading)
                            Text(member.gcash.ifEmpty { "no number yet" }, style = MetaStyle, color = Subtitle)
                        }
                    }
                    Text(peso(net), style = AmountRowStyle, color = if (net < 0) ErrorText else BrandText)
                }
            }
        }
        if (isTreasurer(state, trip)) {
            LabeledField("Add friend", name) { name = it }
            PillButton("Add", true, { vm.show(vm.store.addMember(name, "").message); name = "" }, Modifier.fillMaxWidth(), Icons.Default.Add)
        }
    }
}

@Composable
private fun AddExpenseScreen(vm: TallyViewModel, editId: String?, done: () -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val existing = trip.expenses.find { it.id == editId }
    var draft by remember { mutableStateOf(existing?.let { vm.draftForEdit(it) } ?: newExpenseDraft(trip, state.`as`.ifEmpty { trip.treasurer })) }
    var step by remember { mutableStateOf(if (editId == null) "amount" else "form") }
    var sheet by remember { mutableStateOf("") }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) vm.photoDataUrl(uri)?.let { draft = draft.copy(photoUrl = it, photoType = "receipt") }
    }
    val canContinue = (parsePeso(draft.amount) ?: 0L) > 0L
    val amountFocus = remember { FocusRequester() }
    LaunchedEffect(step) { if (step == "amount") amountFocus.requestFocus() }
    Box(Modifier.fillMaxSize().imePadding()) {
    Column(Modifier.fillMaxSize()) {
        PageHeader(if (editId == null) "Add Expense" else "Edit Expense", {
            if (step == "form" && editId == null) step = "amount" else done()
        })
        if (step == "amount") {
            Column(Modifier.weight(1f).fillMaxWidth().background(Brush.verticalGradient(listOf(White, Lime50))), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                BasicTextField(
                    draft.amount,
                    { value -> if (value.isEmpty() || parsePeso(value) != null || value == ".") draft = draft.copy(amount = value) },
                    modifier = Modifier.fillMaxWidth().focusRequester(amountFocus),
                    textStyle = AmountStyle.copy(color = Color.Transparent, textAlign = TextAlign.Center),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    decorationBox = { inner ->
                        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(draftAmountLabel(draft.amount), style = AmountStyle, color = BrandText)
                            Text("How much? (₱)", style = TitleRowStyle, color = Heading)
                            Box(Modifier.fillMaxWidth().height(24.dp), contentAlignment = Alignment.Center) { inner() }
                        }
                    },
                )
            }
            Box(Modifier.fillMaxWidth().padding(ScreenPad), contentAlignment = Alignment.Center) {
                PillButton("Continue", true, { if (canContinue) step = "form" })
            }
        } else {
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                Column(Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(White, Lime50))).padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Box(Modifier.size(98.dp)) {
                        Box(
                            Modifier.size(98.dp).clip(RoundedCornerShape(32.dp)).background(BrandMuted).border(4.dp, White, RoundedCornerShape(32.dp)).clickable {
                                picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                            },
                            contentAlignment = Alignment.Center,
                        ) {
                            if (draft.photoUrl != null) ExpenseThumb(draft.photoUrl, size = 98) else Icon(Icons.Outlined.ReceiptLong, null, tint = BrandText, modifier = Modifier.size(24.dp))
                        }
                        Box(
                            Modifier.align(Alignment.BottomEnd).size(24.dp).clip(RoundedCornerShape(FullRadius)).background(White).border(1.dp, CardStroke, RoundedCornerShape(FullRadius)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Default.Add, null, tint = Heading, modifier = Modifier.size(14.dp))
                        }
                    }
                    Text(draftAmountLabel(draft.amount), style = AmountStyle, color = BrandText, modifier = Modifier.clickable { step = "amount" })
                    Text("How much? (₱)", style = TitleRowStyle, color = Heading)
                }
                Column(Modifier.padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(FillSubtle).clickable { sheet = "title" }.padding(16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Aa", style = FieldLabelStyle, color = BrandText)
                        Text(draft.title.ifEmpty { "Add description" }, style = TitleRowStyle, color = if (draft.title.isEmpty()) Subtitle else Heading)
                    }
                    ExpensePickRow("Who fronted?", memberName(trip, draft.payer)) { sheet = "payer" }
                    ExpensePickRow("How to split?", methodCopy(draft.method)) { sheet = "method" }
                    ExpensePickRow("More options", "") { sheet = "more" }
                    if (draft.method == "item") {
                        draft.items.forEachIndexed { index, item ->
                            LabeledField("Item ${index + 1}", item.name) { value ->
                                draft = draft.copy(items = draft.items.mapIndexed { i, row -> if (i == index) row.copy(name = value) else row })
                            }
                            LabeledField("Price", item.price) { value ->
                                draft = draft.copy(items = draft.items.mapIndexed { i, row -> if (i == index) row.copy(price = value) else row })
                            }
                        }
                        PillButton("Add item", false, { draft = draft.copy(items = draft.items + ItemDraft(eaters = draft.participants)) }, Modifier.fillMaxWidth(), Icons.Default.Add)
                    }
                    if (draft.payers.size > 1) {
                        draft.payers.forEachIndexed { index, payer ->
                            LabeledField("${memberName(trip, payer.id)} paid", payer.amount) { value ->
                                draft = draft.copy(payers = draft.payers.mapIndexed { i, row -> if (i == index) row.copy(amount = value) else row })
                            }
                        }
                    }
                    if (draft.method == "custom") {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip("Amounts", draft.customKind == "amount") { draft = draft.copy(customKind = "amount") }
                            FilterChip("Percent", draft.customKind == "percent") { draft = draft.copy(customKind = "percent") }
                            FilterChip("Shares", draft.customKind == "share") { draft = draft.copy(customKind = "share") }
                        }
                        draft.participants.forEach { id ->
                            LabeledField(memberName(trip, id), draft.custom[id] ?: "") { value ->
                                draft = draft.copy(custom = draft.custom + (id to value))
                            }
                        }
                    }
                    if (draft.method == "exclude") {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text("Who's not in?", style = TitleRowStyle, color = Heading)
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                activeMembers(trip).forEach { member ->
                                    val out = member.id in draft.ex
                                    FieldRow(member.name, if (out) "Out" else "In") {
                                        draft = draft.copy(ex = if (out) draft.ex - member.id else draft.ex + member.id)
                                    }
                                }
                            }
                        }
                    }
                    if (draft.method == "libre") {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text("Who gets it free?", style = TitleRowStyle, color = Heading)
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                activeMembers(trip).forEach { member ->
                                    val on = draft.treats.any { it.id == member.id }
                                    FieldRow(member.name, if (on) "Free" else "") {
                                        draft = draft.copy(
                                            treats = if (on) draft.treats.filter { it.id != member.id } else draft.treats + TreatDraft(member.id),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
            Box(Modifier.fillMaxWidth().padding(ScreenPad), contentAlignment = Alignment.Center) {
                PillButton(if (trip.open || isTreasurer(state, trip)) "Save & approve expense" else "Save expense", true, {
                    val result = if (editId == null) vm.store.addExpense(draft) else vm.store.editExpense(editId, draft)
                    vm.show(result.message)
                    if (result.ok) done()
                })
            }
        }
    }
        if (sheet == "title") {
            Sheet("Description") {
                LabeledField("What was it?", draft.title) { draft = draft.copy(title = it) }
                PillButton("Done", true, { sheet = "" }, Modifier.fillMaxWidth())
            }
        }
        if (sheet == "payer") {
            Sheet("Who fronted?") {
                Text("Add who pays the bill", style = BodyStyle, color = Subtitle)
                activeMembers(trip).forEach { member ->
                    FieldRow(member.name, if (draft.payer == member.id) "Selected" else "") {
                        draft = draft.copy(payer = member.id, payers = listOf(PayerDraft(member.id, draft.amount)))
                        sheet = ""
                    }
                }
                PillButton("Add more payer", false, {
                    draft = draft.copy(payers = activeMembers(trip).map { PayerDraft(it.id) })
                    sheet = ""
                }, Modifier.fillMaxWidth(), Icons.Default.Add)
                PillButton("Done", true, { sheet = "" }, Modifier.fillMaxWidth())
            }
        }
        if (sheet == "split") {
            Sheet("Split between") {
                activeMembers(trip).forEach { member ->
                    val on = member.id in draft.participants
                    FieldRow(member.name, if (on) "In" else "Out") {
                        draft = draft.copy(participants = if (on) draft.participants - member.id else draft.participants + member.id)
                    }
                }
                PillButton("Done", true, { sheet = "" }, Modifier.fillMaxWidth())
            }
        }
        if (sheet == "method") {
            Sheet("How to split?") {
                listOf("even" to "Even split", "item" to "By item", "custom" to "Custom", "exclude" to "Exclude", "libre" to "Treat").forEach { (id, label) ->
                    FieldRow(label, if (draft.method == id) "Selected" else "") {
                        draft = draft.copy(method = id)
                        sheet = ""
                    }
                }
            }
        }
        if (sheet == "more") {
            Sheet("More options") {
                FieldRow("Split between", "${draft.participants.size} people") { sheet = "split" }
                FieldRow("Service charge", if (draft.sc) "On" else "Off") { draft = draft.copy(sc = !draft.sc) }
                PillButton("Done", true, { sheet = "" }, Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun ExpensePickRow(label: String, value: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(FillSubtle).clickable(onClick = onClick).padding(16.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = TitleRowStyle, color = Heading)
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (value.isNotEmpty()) {
                Text(value, style = BodyStyle, color = BrandText, modifier = Modifier.clip(RoundedCornerShape(FullRadius)).background(FocusRing).border(1.dp, FocusStroke, RoundedCornerShape(FullRadius)).padding(horizontal = 12.dp, vertical = 6.dp))
            }
            ChevronButton(onClick)
        }
    }
}

@Composable
private fun ExpenseSummaryScreen(vm: TallyViewModel, id: String, onBack: () -> Unit, onEdit: (String) -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val expense = trip.expenses.find { it.id == id } ?: return
    val shares = sharesOf(trip, expense)
    Column(Modifier.fillMaxSize()) {
        PageHeader("Trip Expenses", onBack)
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Box(Modifier.width(40.dp).height(4.dp).clip(RoundedCornerShape(FullRadius)).background(Gray300))
            ExpenseThumb(expense.photoUrl, size = 96)
            Text(peso(totalOf(expense)), style = AmountStyle, color = BrandText)
            Text(expense.title, style = TitleRowStyle, color = Heading)
            SummaryLine("Fronted by:", memberName(trip, expense.payer))
            SummaryLine("Split method:", methodCopy(expense.method))
            shares.forEach { (memberId, amount) ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        UserAvatar(initial(memberName(trip, memberId)))
                        Text(memberName(trip, memberId), style = TitleRowStyle, color = Heading)
                    }
                    Text(peso(amount), style = TitleRowStyle, color = Heading)
                }
            }
            SummaryLine("Total Expense:", peso(totalOf(expense)))
            if (expense.items.isNotEmpty()) expense.items.forEach { Text("${it.name} ${peso(it.price)}", style = BodyStyle, color = Heading) }
        }
        Row(Modifier.fillMaxWidth().padding(ScreenPad), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            if (isTreasurer(state, trip) || expense.addedBy == state.`as`) {
                Box(Modifier.size(56.dp).clip(RoundedCornerShape(FullRadius)).background(OweMuted).clickable { vm.show(vm.store.deleteExpense(expense.id).message); onBack() }, contentAlignment = Alignment.Center) {
                    Text("✕", color = ErrorText)
                }
            }
            PillButton("Edit", true, { onEdit(expense.id) }, Modifier.weight(1f))
        }
        if (isTreasurer(state, trip) && expense.pendingEdit != null) {
            Row(Modifier.padding(ScreenPad), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                PillButton("Keep original", false, { vm.show(vm.store.rejectEdit(expense.id).message) }, Modifier.weight(1f))
                PillButton("Approve edit", true, { vm.show(vm.store.approveEdit(expense.id).message) }, Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun SummaryLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = BodyStyle, color = Subtitle)
        Text(value, style = TitleRowStyle, color = Heading)
    }
}

@Composable
private fun SettingsScreen(vm: TallyViewModel, onBack: () -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf(trip.name) }
    var gcash by remember { mutableStateOf(trip.gcash) }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Settings", onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            LabeledField("Trip name", name) { name = it }
            PillButton("Rename", true, { vm.show(vm.store.renameTrip(name).message) }, Modifier.fillMaxWidth())
            if (isTreasurer(state, trip)) {
                LabeledField("Trip GCash", gcash) { gcash = it }
                PillButton("Save GCash", true, { vm.show(vm.store.setGcash(gcash).message) }, Modifier.fillMaxWidth())
                PillButton(if (trip.open) "Switch to approval mode" else "Switch to open mode", false, { vm.show(vm.store.setOpen(!trip.open).message) }, Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip("Exact", trip.roundTo == 0) { vm.store.setRoundTo(0) }
                    FilterChip("₱1", trip.roundTo == 100) { vm.store.setRoundTo(100) }
                    FilterChip("₱5", trip.roundTo == 500) { vm.store.setRoundTo(500) }
                }
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    activeMembers(trip).filter { it.id != trip.treasurer }.forEach { member ->
                        FieldRow("Pass crown to ${member.name}", "") { vm.show(vm.store.handoff(member.id).message) }
                        FieldRow("Reset lock ${member.name}", "") { scope.launch { vm.resetLock(member.id) } }
                        FieldRow("Remove ${member.name}", "") { vm.show(vm.store.removeMember(member.id).message) }
                    }
                }
                PillButton("Delete trip", false, { vm.show(vm.store.deleteTrip(trip.id).message); onBack() }, Modifier.fillMaxWidth())
            } else {
                PillButton("Leave trip", false, { vm.show(vm.store.hideTripFromHome(trip.id).message); onBack() }, Modifier.fillMaxWidth())
                var reason by remember { mutableStateOf("") }
                LabeledField("Takeover reason", reason) { reason = it }
                PillButton("Emergency takeover", false, { vm.show(vm.store.emergencyTakeover(state.`as`, reason).message) }, Modifier.fillMaxWidth())
            }
        }
    }
}

@Composable
private fun InviteScreen(vm: TallyViewModel, onBack: () -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val url = inviteUrl(trip.joinCode)
    val context = LocalContext.current
    val qr = remember(url) { qrBitmap(url) }
    Column(Modifier.fillMaxSize().padding(ScreenPad), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
        PageHeader("Invite Barkada", onBack)
        qr?.let { Image(it.asImageBitmap(), null, Modifier.size(220.dp)) }
        TripCodeBadge(trip.joinCode, header = true)
        Text(url, style = BodyStyle, color = Subtitle, textAlign = TextAlign.Center)
        PillButton("Share invite", true, {
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, url)
            }
            context.startActivity(Intent.createChooser(send, "Invite Barkada"))
        }, Modifier.fillMaxWidth())
        PillButton("Copy link", false, { copy(context, url); vm.show("Copied") }, Modifier.fillMaxWidth())
    }
}

@Composable
private fun WrappedScreen(vm: TallyViewModel, onBack: () -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val stats = wrappedStats(trip, vm.now())
    val context = LocalContext.current
    Column(Modifier.fillMaxSize()) {
        PageHeader("Trip Wrapped", onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Image(painterResource(R.drawable.tally_mascot), null, Modifier.size(120.dp))
            Text(trip.name, style = MetricStyle, color = Heading)
            Text(peso(stats.total), style = AmountStyle, color = BrandText)
            Text("${stats.count} expenses · ${stats.days} days · ${peso(stats.perHead)} / head", style = BodyStyle, color = Subtitle)
            Text(getWrappedVerdict(trip, vm.now(), 0), style = BodyStyle, color = Heading, textAlign = TextAlign.Center)
            PillButton("Another roast", false, { cycleWrappedRoast(trip.id) }, Modifier.fillMaxWidth())
            PillButton("Share", true, {
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, wrappedShareText(trip, vm.now()))
                }
                context.startActivity(Intent.createChooser(send, "Trip Wrapped"))
            }, Modifier.fillMaxWidth())
        }
    }
}

@Composable
private fun SearchScreen(vm: TallyViewModel, onBack: () -> Unit, onExpense: (String) -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    var q by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Trip Expenses", onBack) { IconButtonBox(Icons.Default.Search, onBack) }
        Column(Modifier.padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            LabeledField("Search expenses", q) { q = it }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                trip.expenses.filter { it.title.contains(q, true) }.forEach { expense ->
                    ExpenseRow(expense.title, "${memberName(trip, expense.payer)} paid • ${methodCopy(expense.method)}", totalOf(expense), expense.status != "approved", expense.photoUrl) { onExpense(expense.id) }
                }
            }
        }
    }
}

@Composable
private fun PendingScreen(vm: TallyViewModel, onBack: () -> Unit, onExpense: (String) -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    val pending = trip.expenses.filter { it.status == "pending" }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Trip Expenses", onBack)
        Row(Modifier.padding(horizontal = ScreenPad), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip("Approved", false, onBack)
            FilterChip("Pending", true) {}
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            pending.forEach { expense ->
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    ExpenseRow(expense.title, "${memberName(trip, expense.payer)} paid • ${methodCopy(expense.method)}", totalOf(expense), true, expense.photoUrl) { onExpense(expense.id) }
                    if (isTreasurer(state, trip)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            PillButton("Reject", false, { vm.show(vm.store.rejectExpense(expense.id, "Please revise").message) }, Modifier.weight(1f))
                            PillButton("Approve", true, { vm.show(vm.store.approveExpense(expense.id).message) }, Modifier.weight(1f))
                        }
                    }
                }
            }
        }
        if (isTreasurer(state, trip) && pending.isNotEmpty()) {
            Box(Modifier.fillMaxWidth().padding(ScreenPad), contentAlignment = Alignment.Center) {
                PillButton("Approve All (${pending.size})", true, { vm.show(vm.store.approveAllPending().message) })
            }
        }
    }
}

@Composable
private fun SeeAllExpensesScreen(vm: TallyViewModel, onBack: () -> Unit, onExpense: (String) -> Unit, onSearch: () -> Unit) {
    val state by vm.state.collectAsState()
    val trip = activeTrip(state) ?: return
    var tab by remember { mutableStateOf("approved") }
    val rows = trip.expenses.filter { if (tab == "pending") it.status == "pending" else it.status == "approved" }
    Column(Modifier.fillMaxSize()) {
        PageHeader("Trip Expenses", onBack) { IconButtonBox(Icons.Default.Search, onSearch) }
        Row(Modifier.padding(horizontal = ScreenPad), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip("Approved", tab == "approved") { tab = "approved" }
            FilterChip("Pending", tab == "pending") { tab = "pending" }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(ScreenPad), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            rows.forEach { expense ->
                ExpenseRow(expense.title, "${memberName(trip, expense.payer)} paid • ${methodCopy(expense.method)}", totalOf(expense), expense.status != "approved", expense.photoUrl) { onExpense(expense.id) }
            }
        }
    }
}

@Composable
private fun LabeledField(label: String, value: String, onChange: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
        Text(label, style = MetaStyle, color = Subtitle)
        BasicTextField(
            value,
            onChange,
            textStyle = TitleRowStyle.copy(color = Heading),
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(FullRadius)).border(1.dp, Gray200, RoundedCornerShape(FullRadius)).padding(horizontal = 16.dp, vertical = 12.dp),
        )
    }
}

@Composable
private fun Sheet(title: String, content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize().background(Gray950.copy(alpha = 0.35f))) {
        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp)).background(White).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(Modifier.align(Alignment.CenterHorizontally).width(24.dp).height(2.dp).background(Gray300))
            Text(title, style = HeadingStyle, color = Heading)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { content() }
        }
    }
}

private fun copy(context: Context, text: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText("tally", text))
}

private fun qrBitmap(text: String): Bitmap? = try {
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 512, 512)
    Bitmap.createBitmap(512, 512, Bitmap.Config.RGB_565).also { bmp ->
        for (x in 0 until 512) for (y in 0 until 512) {
            bmp.setPixel(x, y, if (matrix[x, y]) android.graphics.Color.BLACK else android.graphics.Color.WHITE)
        }
    }
} catch (_: Exception) {
    null
}
