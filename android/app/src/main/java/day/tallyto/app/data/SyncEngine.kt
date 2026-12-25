package day.tallyto.app.data

import day.tallyto.app.domain.flushPayload
import day.tallyto.app.domain.isSeedTripId
import day.tallyto.app.domain.makeJoinCode
import day.tallyto.app.domain.shouldClearDirty
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

class SyncEngine(
    private val store: TallyStore,
    private val api: SupabaseApi,
    private val scope: CoroutineScope,
    private val onToast: (String) -> Unit = {},
) {
    private val mutex = Mutex()
    private var flushing = false
    private var queued = false

    fun start() {
        scope.launch {
            val uid = api.ensureAnonymousSession()
            if (uid.isNotEmpty()) store.setAuthUid(uid)
            flushDirtyTrips()
        }
        scope.launch {
            store.state.collect { flushDirtyTrips() }
        }
        scope.launch {
            var lastId: String? = null
            store.state.collect { state ->
                val id = state.activeId
                if (id == lastId) return@collect
                lastId = id
                if (id == null || isSeedTripId(id) || !api.configured) return@collect
                launch { pollTrip(id) }
            }
        }
    }

    private suspend fun pollTrip(id: String) {
        val changes = api.lakadChanges(id)
        val realtimeJob = if (changes != null) {
            scope.launch {
                try {
                    api.subscribe(id)
                    changes.collect {
                        val remote = api.fetchRemoteTrip(id)
                        if (remote != null) store.applyRemoteTrip(remote.first, false)
                    }
                } catch (_: Exception) {
                }
            }
        } else {
            null
        }
        try {
            while (kotlinx.coroutines.currentCoroutineContext().isActive && store.snapshot().activeId == id) {
                val remote = api.fetchRemoteTrip(id)
                if (remote != null) store.applyRemoteTrip(remote.first, false)
                delay(8000)
            }
        } finally {
            realtimeJob?.cancel()
            api.unsubscribe(id)
        }
    }

    suspend fun flushDirtyTrips() {
        mutex.withLock {
            if (flushing) {
                queued = true
                return
            }
            flushing = true
        }
        try {
            do {
                queued = false
                flushOnce()
            } while (queued)
        } finally {
            mutex.withLock { flushing = false }
        }
        if (queued) flushDirtyTrips()
    }

    private suspend fun flushOnce() {
        if (!api.configured) return
        val uid = api.ensureAnonymousSession()
        if (uid.isNotEmpty() && store.snapshot().authUid != uid) store.setAuthUid(uid)
        if (uid.isEmpty()) return
        store.snapshot().dirtyIds.filter { !isSeedTripId(it) }.forEach { flushTrip(it) }
    }

    private suspend fun flushTrip(id: String) {
        repeat(8) { attempt ->
            val trip = store.snapshot().lakads.find { it.id == id } ?: return
            if (isSeedTripId(trip.id)) return
            val remote = api.fetchRemoteTrip(id)
            val latest = store.snapshot().lakads.find { it.id == id }
            val next = flushPayload(latest, remote?.first) ?: return
            val cas = if (remote != null) if (attempt >= 7) "" else remote.second else null
            var result = api.upsertRemoteTrip(next, cas)
            if (!result.ok && result.taken) {
                val taken = store.snapshot().lakads.map { it.joinCode } + next.joinCode
                val renamed = next.copy(joinCode = makeJoinCode(next.name, taken))
                result = api.upsertRemoteTrip(renamed, cas)
            }
            if (result.stale) return@repeat
            if (result.ok) {
                val written = result.trip ?: next
                val local = store.snapshot().lakads.find { it.id == id }
                val clear = local == null || shouldClearDirty(local, written)
                store.applyRemoteTrip(written, clear)
                if (!clear) return@repeat
                return
            }
            onToast("Sync failed: ${result.message}")
            return
        }
    }

    suspend fun restoreFromCloud() {
        val trips = api.fetchMyRemoteLakads()
        if (trips.isNotEmpty()) store.restoreFromCloud(trips)
    }
}
