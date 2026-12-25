package day.tallyto.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import day.tallyto.app.domain.parseJoinCodeFromInput
import day.tallyto.app.ui.TallyApp
import io.github.jan.supabase.auth.handleDeeplinks

class MainActivity : ComponentActivity() {
    private val vm: TallyViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        handleIntent(intent)
        vm.api.client?.handleDeeplinks(intent) {
            vm.onAuthReturn()
        }
        setContent {
            val hydrated by vm.hydrated.collectAsState()
            TallyApp(vm, hydrated)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
        vm.api.client?.handleDeeplinks(intent) {
            vm.onAuthReturn()
        }
    }

    private fun handleIntent(intent: Intent?) {
        val data = intent?.data ?: return
        val code = parseJoinCodeFromInput(data.toString()) ?: data.lastPathSegment?.let { parseJoinCodeFromInput(it) }
        if (code != null) vm.show("join:$code")
        if (data.scheme == "tally" && data.host == "auth") {
            vm.show("auth")
        }
    }
}
