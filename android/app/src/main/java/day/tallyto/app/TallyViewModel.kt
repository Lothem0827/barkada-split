package day.tallyto.app

import android.app.Application
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import day.tallyto.app.data.OnboardDraft
import day.tallyto.app.data.Persist
import day.tallyto.app.data.SupabaseApi
import day.tallyto.app.data.SyncEngine
import day.tallyto.app.data.TallyStore
import day.tallyto.app.domain.AppState
import day.tallyto.app.domain.ExpenseDraft
import day.tallyto.app.domain.hashPin
import day.tallyto.app.domain.nowTs
import day.tallyto.app.domain.pinKey
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream

class TallyViewModel(app: Application) : AndroidViewModel(app) {
    private val persist = Persist(app)
    val api = SupabaseApi()
    val store: TallyStore
    val sync: SyncEngine
    val hydrated = MutableStateFlow(false)
    val toast = MutableStateFlow("")
    val joinPreview = MutableStateFlow<day.tallyto.app.data.TripPreview?>(null)

    init {
        store = TallyStore(
            onFlush = { viewModelScope.launch { sync.flushDirtyTrips() } },
            onDeleteRemote = { id -> viewModelScope.launch { api.deleteRemoteTrip(id) } },
            onBroadcastTakeover = { id, treasurer, entry -> viewModelScope.launch { api.broadcastTakeover(id, treasurer, entry) } },
        )
        sync = SyncEngine(store, api, viewModelScope) { toast.value = it }
        viewModelScope.launch {
            store.hydrate(persist.load())
            hydrated.value = true
            sync.start()
            store.state.collect { persist.save(it) }
        }
    }

    val state: StateFlow<AppState> = store.state.stateIn(viewModelScope, SharingStarted.Eagerly, store.snapshot())

    fun now() = nowTs(store.snapshot())

    fun show(message: String) {
        toast.value = message
    }

    fun photoDataUrl(uri: Uri): String? {
        return try {
            val bytes = getApplication<Application>().contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return null
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
            val scale = minOf(1f, 800f / maxOf(bitmap.width, bitmap.height).toFloat())
            val scaled = if (scale < 1f) Bitmap.createScaledBitmap(bitmap, (bitmap.width * scale).toInt(), (bitmap.height * scale).toInt(), true) else bitmap
            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, 72, out)
            "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        } catch (_: Exception) {
            null
        }
    }

    suspend fun claimSeat(trip: day.tallyto.app.domain.Trip, memberId: String, name: String, gcash: String, pin: String): Boolean {
        var working = trip
        val remote = api.claimSeatRemote(trip.id, memberId, name, gcash, pin)
        if (remote != null) working = remote
        val localHash = store.snapshot().pinHashes[pinKey(trip.id, memberId)]
        val localOk = pin.isNotEmpty() && localHash != null && hashPin(pin, trip.id + ":" + memberId) == localHash
        val remoteOk = pin.isNotEmpty() && api.verifySeatPinRemote(trip.id, memberId, pin)
        val result = store.claimSeatLocal(working, memberId, name, gcash, pin, localOk || remoteOk)
        show(result.message)
        if (result.ok && result.tripId != null) store.openTrip(result.tripId)
        return result.ok
    }

    suspend fun lookupJoin(code: String) {
        joinPreview.value = api.fetchTripPreview(code)
        if (joinPreview.value == null) {
            val local = store.snapshot().lakads.find { it.joinCode.equals(code, true) }
            if (local != null) {
                joinPreview.value = day.tallyto.app.data.TripPreview(local.id, local.joinCode, local.name, local.treasurer, local.open, local.gcash, local.members)
            }
        }
    }

    suspend fun resetLock(memberId: String) {
        val trip = store.snapshot().lakads.find { it.id == store.snapshot().activeId } ?: return
        api.resetSeatLockRemote(trip.id, memberId)
        show(store.resetSeatLockLocal(memberId).message)
    }

    suspend fun restoreGoogle() {
        sync.restoreFromCloud()
        show("Cloud trips restored")
    }

    suspend fun linkGoogle() {
        show(api.linkGoogle())
    }

    suspend fun signInGoogle() {
        show(api.signInGoogle())
    }

    fun onAuthReturn() {
        viewModelScope.launch {
            val uid = api.currentUid()
            if (uid.isNotEmpty()) store.setAuthUid(uid)
            sync.restoreFromCloud()
            show(if (api.hasGoogle()) "Google linked. Same seats on any phone." else "Signed in")
        }
    }

    fun draftForEdit(expense: day.tallyto.app.domain.Expense): ExpenseDraft = ExpenseDraft(
        id = expense.id,
        title = expense.title,
        amount = ((expense.amount) / 100.0).let { if (expense.amount % 100 == 0L) (expense.amount / 100).toString() else String.format("%.2f", expense.amount / 100.0) },
        sc = expense.sc,
        payer = expense.payer,
        method = expense.method,
        ex = expense.ex,
        items = expense.items.map { day.tallyto.app.domain.ItemDraft(it.name, String.format("%.2f", it.price / 100.0), it.eaters) },
        photoUrl = expense.photoUrl,
        photoType = expense.photoType,
        participants = expense.participants ?: emptyList(),
        customKind = expense.customKind ?: "share",
        custom = expense.custom?.mapValues { String.format("%.2f", it.value / 100.0) } ?: emptyMap(),
        payers = expense.payers?.map { day.tallyto.app.domain.PayerDraft(it.id, String.format("%.2f", it.amount / 100.0)) } ?: listOf(day.tallyto.app.domain.PayerDraft(expense.payer)),
    )
}
