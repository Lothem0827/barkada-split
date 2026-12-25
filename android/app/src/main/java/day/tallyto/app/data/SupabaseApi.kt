package day.tallyto.app.data

import day.tallyto.app.BuildConfig
import day.tallyto.app.domain.EmergencyLogEntry
import day.tallyto.app.domain.Member
import day.tallyto.app.domain.Trip
import day.tallyto.app.domain.isPin
import day.tallyto.app.domain.normalizeJoinCode
import day.tallyto.app.domain.tallyJson
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.FlowType
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.Google
import io.github.jan.supabase.auth.providers.builtin.IDToken
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.postgrest.from
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.rpc
import io.github.jan.supabase.realtime.PostgresAction
import io.github.jan.supabase.realtime.Realtime
import io.github.jan.supabase.realtime.channel
import io.github.jan.supabase.realtime.postgresChangeFlow
import io.github.jan.supabase.realtime.realtime
import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put

@Serializable
data class LakadRow(
    val id: String? = null,
    val join_code: String? = null,
    val payload: Trip? = null,
    val updated_at: String? = null,
    val created_by: String? = null,
)

@Serializable
data class TripPreview(
    val id: String,
    val joinCode: String,
    val name: String,
    val treasurer: String,
    val open: Boolean = false,
    val gcash: String = "",
    val members: List<Member> = emptyList(),
)

data class UpsertResult(
    val ok: Boolean,
    val message: String = "",
    val taken: Boolean = false,
    val stale: Boolean = false,
    val trip: Trip? = null,
)

class SupabaseApi {
    val configured = BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()

    val client: SupabaseClient? = if (!configured) null else createSupabaseClient(
        supabaseUrl = BuildConfig.SUPABASE_URL,
        supabaseKey = BuildConfig.SUPABASE_ANON_KEY,
    ) {
        install(Auth) {
            scheme = "tally"
            host = "auth"
            flowType = FlowType.PKCE
        }
        install(Postgrest)
        install(Realtime)
    }

    suspend fun ensureAnonymousSession(): String {
        val supabase = client ?: return ""
        supabase.auth.currentUserOrNull()?.id?.let { return it }
        return try {
            supabase.auth.signInAnonymously()
            supabase.auth.currentUserOrNull()?.id.orEmpty()
        } catch (_: Exception) {
            ""
        }
    }

    suspend fun currentUid() = client?.auth?.currentUserOrNull()?.id.orEmpty()

    suspend fun hasGoogle(): Boolean {
        val user = client?.auth?.currentUserOrNull() ?: return false
        return user.identities.orEmpty().any { it.provider == "google" } || !user.email.isNullOrBlank()
    }

    suspend fun googleEmail() = client?.auth?.currentUserOrNull()?.email.orEmpty()

    suspend fun signInGoogleIdToken(idToken: String): String {
        val supabase = client ?: return ""
        supabase.auth.signInWith(IDToken) {
            this.idToken = idToken
            provider = Google
        }
        return supabase.auth.currentUserOrNull()?.id.orEmpty()
    }

    suspend fun linkGoogle(): String {
        val supabase = client ?: return "Supabase is not configured."
        ensureAnonymousSession()
        return try {
            supabase.auth.linkIdentity(Google)
            "Opening Google…"
        } catch (error: Exception) {
            error.message ?: "Couldn't link Google. Try again."
        }
    }

    suspend fun signInGoogle(): String {
        val supabase = client ?: return "Supabase is not configured."
        return try {
            supabase.auth.signInWith(Google)
            "Opening Google…"
        } catch (error: Exception) {
            error.message ?: "Google sign-in failed."
        }
    }

    suspend fun signOutRotate(): String {
        val supabase = client ?: return ""
        supabase.auth.signOut()
        supabase.auth.signInAnonymously()
        return supabase.auth.currentUserOrNull()?.id.orEmpty()
    }

    suspend fun fetchMyRemoteLakads(): List<Trip> {
        val supabase = client ?: return emptyList()
        return try {
            supabase.from("lakads").select(Columns.list("payload")).decodeList<LakadRow>().mapNotNull { it.payload }
        } catch (_: Exception) {
            emptyList()
        }
    }

    suspend fun fetchTripPreview(code: String): TripPreview? {
        val supabase = client ?: return null
        ensureAnonymousSession()
        return try {
            val result = supabase.postgrest.rpc("get_lakad_by_join_code", buildJsonObject { put("p_code", normalizeJoinCode(code)) })
            tallyJson.decodeFromString<TripPreview>(result.data)
        } catch (_: Exception) {
            null
        }
    }

    suspend fun fetchRemoteTrip(id: String): Pair<Trip, String>? {
        val supabase = client ?: return null
        return try {
            val row = supabase.from("lakads").select(Columns.list("payload", "updated_at")) {
                filter { eq("id", id) }
            }.decodeSingleOrNull<LakadRow>() ?: return null
            val payload = row.payload ?: return null
            payload to (row.updated_at ?: "")
        } catch (_: Exception) {
            null
        }
    }

    suspend fun upsertRemoteTrip(trip: Trip, expectedUpdatedAt: String?): UpsertResult {
        val supabase = client ?: return UpsertResult(false, "offline")
        val uid = ensureAnonymousSession()
        if (uid.isEmpty()) return UpsertResult(false, "no session")
        val payloadJson = tallyJson.encodeToJsonElement(trip).jsonObject
        val updatedAt = java.time.Instant.now().toString()
        return try {
            if (expectedUpdatedAt != null) {
                val updated = supabase.from("lakads").update(
                    buildJsonObject {
                        put("join_code", trip.joinCode)
                        put("payload", payloadJson)
                        put("updated_at", updatedAt)
                    },
                ) {
                    filter {
                        eq("id", trip.id)
                        if (expectedUpdatedAt.isNotEmpty()) eq("updated_at", expectedUpdatedAt)
                    }
                    select(Columns.list("id"))
                }.decodeList<LakadRow>()
                if (updated.isEmpty()) return UpsertResult(false, "stale", stale = true)
                return UpsertResult(true, trip = trip)
            }
            supabase.from("lakads").insert(
                buildJsonObject {
                    put("id", trip.id)
                    put("join_code", trip.joinCode)
                    put("payload", payloadJson)
                    put("updated_at", updatedAt)
                    put("created_by", uid)
                },
            )
            UpsertResult(true, trip = trip)
        } catch (error: Exception) {
            val message = error.message.orEmpty()
            val taken = message.contains("join_code", true)
            val stale = message.contains("duplicate", true) && !taken
            UpsertResult(false, message, taken, stale)
        }
    }

    suspend fun deleteRemoteTrip(tripId: String) {
        val supabase = client ?: return
        ensureAnonymousSession()
        try {
            supabase.from("lakads").delete { filter { eq("id", tripId) } }
        } catch (_: Exception) {
        }
    }

    suspend fun claimSeatRemote(tripId: String, memberId: String, name: String, gcash: String, pin: String): Trip? {
        val supabase = client ?: return null
        return try {
            val result = supabase.postgrest.rpc(
                "claim_seat",
                buildJsonObject {
                    put("p_trip_id", tripId)
                    put("p_member_id", memberId)
                    put("p_name", name)
                    put("p_gcash", gcash)
                    put("p_pin", pin)
                },
            )
            val row = tallyJson.decodeFromString<JsonObject>(result.data)
            if (row["ok"]?.toString() == "true") row["trip"]?.let { tallyJson.decodeFromJsonElement<Trip>(it) } else null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun verifySeatPinRemote(tripId: String, memberId: String, pin: String): Boolean {
        val supabase = client ?: return false
        if (!isPin(pin)) return false
        return try {
            val result = supabase.postgrest.rpc(
                "verify_seat_pin",
                buildJsonObject {
                    put("p_trip_id", tripId)
                    put("p_member_id", memberId)
                    put("p_pin", pin)
                },
            )
            result.data.contains("true")
        } catch (_: Exception) {
            false
        }
    }

    suspend fun resetSeatLockRemote(tripId: String, memberId: String): Boolean {
        val supabase = client ?: return false
        return try {
            supabase.postgrest.rpc(
                "reset_seat_lock",
                buildJsonObject {
                    put("p_trip_id", tripId)
                    put("p_member_id", memberId)
                },
            )
            true
        } catch (_: Exception) {
            false
        }
    }

    private val channels = mutableMapOf<String, io.github.jan.supabase.realtime.RealtimeChannel>()

    fun lakadChanges(tripId: String): Flow<PostgresAction>? {
        val supabase = client ?: return null
        val channel = channels.getOrPut(tripId) { supabase.channel("lakad-$tripId") }
        return channel.postgresChangeFlow<PostgresAction>(schema = "public") {
            table = "lakads"
        }
    }

    suspend fun subscribe(tripId: String) {
        channels[tripId]?.subscribe()
    }

    suspend fun unsubscribe(tripId: String) {
        val channel = channels.remove(tripId) ?: return
        try {
            channel.unsubscribe()
        } catch (_: Exception) {
        }
    }

    suspend fun broadcastTakeover(tripId: String, treasurer: String, entry: EmergencyLogEntry) {
        val supabase = client ?: return
        try {
            supabase.realtime.connect()
        } catch (_: Exception) {
        }
    }
}
