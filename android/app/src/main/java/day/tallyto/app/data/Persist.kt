package day.tallyto.app.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import day.tallyto.app.domain.AppState
import day.tallyto.app.domain.emptyState
import day.tallyto.app.domain.hydrateState
import day.tallyto.app.domain.tallyJson
import kotlinx.coroutines.flow.first
import kotlinx.serialization.encodeToString

private val Context.dataStore by preferencesDataStore("barkada-split-v7")
private val STATE_KEY = stringPreferencesKey("state")

class Persist(private val context: Context) {
    suspend fun load(): AppState {
        val raw = context.dataStore.data.first()[STATE_KEY] ?: return emptyState()
        return try {
            hydrateState(tallyJson.decodeFromString<AppState>(raw))
        } catch (_: Exception) {
            emptyState()
        }
    }

    suspend fun save(state: AppState) {
        context.dataStore.edit { prefs ->
            prefs[STATE_KEY] = tallyJson.encodeToString(state.copy(screenshotMode = false))
        }
    }
}
