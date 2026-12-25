package day.tallyto.app.data

import day.tallyto.app.domain.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class OnboardDraft(
    val name: String = "",
    val gcash: String = "",
    val avatar: String = "😎",
    val persona: String = "default",
    val bankNote: String = "",
)

class TallyStore(
    initial: AppState = emptyState(),
    private val onFlush: () -> Unit = {},
    private val onDeleteRemote: (String) -> Unit = {},
    private val onBroadcastTakeover: (String, String, EmergencyLogEntry) -> Unit = { _, _, _ -> },
) {
    private val _state = MutableStateFlow(initial)
    val state: StateFlow<AppState> = _state.asStateFlow()

    fun snapshot() = _state.value

    private fun set(next: AppState) {
        _state.value = next
    }

    private fun update(block: (AppState) -> AppState) {
        _state.update(block)
    }

    private fun markDirty(state: AppState, tripId: String): AppState {
        if (isSeedTripId(tripId) || tripId in state.dirtyIds) return state
        return state.copy(dirtyIds = state.dirtyIds + tripId)
    }

    private fun withTrip(state: AppState, tripId: String, updater: (Trip) -> Trip?): AppState {
        val index = state.lakads.indexOfFirst { it.id == tripId }
        if (index < 0) return state
        val nextTrip = updater(state.lakads[index])
        if (nextTrip == null) {
            val lakads = state.lakads.filter { it.id != tripId }
            return state.copy(
                lakads = lakads,
                activeId = lakads.firstOrNull()?.id,
                tab = "home",
                screenshotMode = false,
                dirtyIds = state.dirtyIds.filter { it != tripId },
            )
        }
        val lakads = state.lakads.toMutableList().also { it[index] = nextTrip }
        onFlush()
        return markDirty(state.copy(lakads = lakads), tripId)
    }

    private fun dropTrip(state: AppState, tripId: String, hidden: List<String> = state.hiddenTripIds) = state.copy(
        lakads = state.lakads.filter { it.id != tripId },
        activeId = null,
        tab = "home",
        screenshotMode = false,
        dirtyIds = state.dirtyIds.filter { it != tripId },
        hiddenTripIds = hidden,
    )

    private fun ensureViewer(state: AppState, trip: Trip): AppState {
        if (trip.members.any { it.id == state.`as` }) return state
        val mine = trip.members.find { !it.claimedByUid.isNullOrEmpty() && it.claimedByUid == state.authUid }
        return state.copy(`as` = mine?.id ?: trip.treasurer)
    }

    private fun upsertTrip(state: AppState, trip: Trip, asId: String, profile: Profile = state.profile, pinHashes: Map<String, String> = state.pinHashes): AppState {
        val index = state.lakads.indexOfFirst { it.id == trip.id }
        val lakads = state.lakads.toMutableList()
        if (index >= 0) lakads[index] = trip else lakads.add(0, trip)
        onFlush()
        return markDirty(
            ensureViewer(
                state.copy(
                    lakads = lakads,
                    activeId = trip.id,
                    `as` = asId,
                    tab = "gastos",
                    screenshotMode = false,
                    onboarded = true,
                    showTestTools = false,
                    hiddenTripIds = state.hiddenTripIds.filter { it != trip.id },
                    profile = profile,
                    pinHashes = pinHashes,
                ),
                trip,
            ),
            trip.id,
        )
    }

    private fun applyDraft(state: AppState, draft: OnboardDraft?): AppState {
        if (draft == null) return state
        val persona = if (draft.persona in PERSONAS) draft.persona else state.persona
        return state.copy(
            profile = sanitizeProfile(draft.name.ifEmpty { state.profile.name }, draft.gcash.ifEmpty { state.profile.gcash }, draft.avatar.ifEmpty { state.profile.avatar }, draft.bankNote.ifEmpty { state.profile.bankNote }),
            persona = persona,
        )
    }

    private fun newTripBase(name: String, members: List<Member>, gcash: String, open: Boolean, roundTo: Int, state: AppState) = Trip(
        id = uid("t"),
        joinCode = makeJoinCode(name, state.lakads.map { it.joinCode }),
        name = name,
        treasurer = members.first().id,
        gcash = gcash,
        open = open,
        roundTo = roundTo,
        members = members,
        expenses = emptyList(),
        payments = emptyList(),
        nudges = emptyList(),
    )

    fun hydrate(next: AppState) = set(hydrateState(next))
    fun setAuthUid(uidValue: String) = update { if (it.authUid == uidValue) it else it.copy(authUid = uidValue) }

    fun applyRemoteTrip(trip: Trip, clearDirty: Boolean) = update { state ->
        if (trip.id in state.hiddenTripIds && state.lakads.none { it.id == trip.id }) return@update state
        val current = state.lakads.find { it.id == trip.id }
        val dirty = trip.id in state.dirtyIds
        val next = if (current != null) mergeTrip(current, trip, dirty && !clearDirty) else trip
        val lakads = if (current != null) state.lakads.map { if (it.id == trip.id) next else it } else listOf(next) + state.lakads
        val keepDirty = dirty && (!clearDirty || !shouldClearDirty(current, trip))
        state.copy(
            lakads = lakads,
            lastSyncedAt = System.currentTimeMillis(),
            dirtyIds = if (keepDirty) state.dirtyIds else state.dirtyIds.filter { it != trip.id },
        )
    }

    fun setTab(tab: String) = update { it.copy(tab = tab, screenshotMode = false) }
    fun goHome() = update { it.copy(tab = "home", activeId = null, screenshotMode = false) }
    fun openTrip(id: String, tab: String = "gastos") = update { state ->
        val found = state.lakads.find { it.id == id } ?: return@update state
        ensureViewer(state.copy(activeId = id, tab = if (tab != "home") tab else "gastos", screenshotMode = false), found)
    }

    fun setAs(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (active.members.none { it.id == id }) return ActionResult(false, "Treasurer only.")
        set(state.copy(`as` = id))
        return ActionResult(true, "You're ${memberName(active, id)}")
    }

    fun timeTravel(days: Int): ActionResult {
        val state = snapshot()
        val offset = if (days != 0) state.offset + days else 0
        set(state.copy(offset = offset))
        return ActionResult(true, if (days != 0) "Day +$offset" else "Time reset")
    }

    fun createTrip(name: String, you: String, others: List<String>, gcash: String): ActionResult {
        val state = snapshot()
        val tripName = name.trim().take(60)
        val youName = titleCaseName(you)
        if (tripName.isEmpty()) return ActionResult(false, "Give this trip a name.")
        if (youName.isEmpty()) return ActionResult(false, "Add your name.")
        val number = sanitizeGcash(gcash)
        if (!isValidGcash(number)) return ActionResult(false, "That GCash number looks off.")
        val parsed = collectUniqueNicknames(youName, others)
        if (!parsed.ok) return ActionResult(false, takenNicknameMessage(parsed.existing, parsed.vsYou))
        val names = (listOf(youName) + parsed.extra).take(60)
        val members = names.mapIndexed { index, memberName ->
            Member(uid("m"), memberName, if (index == 0) number else "", if (index == 0) state.authUid.ifEmpty { null } else null)
        }
        val created = newTripBase(tripName, members, number, true, 0, state)
        set(upsertTrip(state, created, created.treasurer))
        return ActionResult(true, "Game $tripName created", created.id)
    }

    fun startLakad(name: String, friends: List<String>, open: Boolean, roundTo: Int, draft: OnboardDraft): ActionResult {
        val state = snapshot()
        val tripName = name.trim().take(60)
        if (tripName.isEmpty()) return ActionResult(false, "Give this trip a name.")
        val you = titleCaseName(draft.name)
        if (you.isEmpty()) return ActionResult(false, "Add your name.")
        if (!isValidGcash(draft.gcash)) return ActionResult(false, "That GCash number looks off.")
        val parsed = collectUniqueNicknames(you, friends)
        if (!parsed.ok) return ActionResult(false, takenNicknameMessage(parsed.existing, parsed.vsYou))
        val extra = parsed.extra.take(59)
        if (extra.isEmpty()) return ActionResult(false, "Add at least one friend.")
        val profile = sanitizeProfile(draft.name, sanitizeGcash(draft.gcash), draft.avatar, draft.bankNote)
        val members = listOf(Member(uid("m"), you, profile.gcash, state.authUid.ifEmpty { null })) +
            extra.map { Member(uid("m"), it, "") }
        val created = newTripBase(tripName, members, profile.gcash, open, roundTo, state)
        set(upsertTrip(applyDraft(state, draft), created, created.treasurer, profile))
        return ActionResult(true, "Game $tripName created", created.id)
    }

    fun saveProfile(draft: OnboardDraft): ActionResult {
        val state = snapshot()
        if (!isValidGcash(draft.gcash)) return ActionResult(false, "That GCash number looks off.")
        val next = applyDraft(state, draft.copy(gcash = sanitizeGcash(draft.gcash)))
        val synced = syncProfileToClaimedMembers(next.lakads, next.profile, next.authUid, next.`as`)
        var merged = next.copy(lakads = synced.first)
        synced.second.forEach { merged = markDirty(merged, it) }
        if (synced.second.isNotEmpty()) onFlush()
        set(merged)
        return ActionResult(true, "Profile saved")
    }

    fun restoreFromCloud(trips: List<Trip>): ActionResult {
        val state = snapshot()
        val lakads = state.lakads.toMutableList()
        for (trip in trips) {
            if (isSeedTripId(trip.id) || trip.id in state.hiddenTripIds) continue
            val index = lakads.indexOfFirst { it.id == trip.id }
            if (index >= 0) lakads[index] = mergeTrip(lakads[index], trip, trip.id in state.dirtyIds)
            else lakads.add(0, trip)
        }
        val profile = profileFromClaimedSeats(lakads, state.authUid, state.profile)
        set(state.copy(lakads = lakads, profile = profile, onboarded = if (profile.name.trim().isNotEmpty()) true else state.onboarded, lastSyncedAt = System.currentTimeMillis()))
        return ActionResult(true, "Restored")
    }

    fun finishOnboarding(): ActionResult {
        set(snapshot().copy(onboarded = true))
        return ActionResult(true, "Saved")
    }

    fun setRecoveryPin(pin: String): ActionResult {
        val state = snapshot()
        val trimmed = pin.trim()
        if (trimmed.isEmpty()) {
            set(state.copy(recoveryPinHash = ""))
            return ActionResult(true, "Recovery PIN cleared")
        }
        if (!isPin(trimmed)) return ActionResult(false, "PIN must be 4 digits.")
        set(state.copy(recoveryPinHash = hashPin(trimmed, "recovery:" + (state.authUid.ifEmpty { "device" }))))
        return ActionResult(true, "Recovery PIN saved")
    }

    fun rebindClaimedUids(fromUid: String, toUid: String): ActionResult {
        val state = snapshot()
        if (fromUid.isEmpty() || toUid.isEmpty() || fromUid == toUid) {
            if (toUid.isNotEmpty() && state.authUid != toUid) set(state.copy(authUid = toUid))
            return ActionResult(true, "")
        }
        var next = state.copy(authUid = toUid)
        val dirty = mutableListOf<String>()
        next = next.copy(lakads = next.lakads.map { trip ->
            var changed = false
            val members = trip.members.map { member ->
                if (member.claimedByUid != fromUid) member else {
                    changed = true
                    member.copy(claimedByUid = toUid)
                }
            }
            if (!changed) trip else {
                dirty += trip.id
                trip.copy(members = members)
            }
        })
        dirty.forEach { next = markDirty(next, it) }
        set(next)
        if (dirty.isNotEmpty()) onFlush()
        return ActionResult(true, "")
    }

    fun signOutLocal(): ActionResult {
        set(emptyState())
        return ActionResult(true, "Signed out")
    }

    fun claimSeatLocal(trip: Trip, memberId: String, draftName: String, gcash: String, pin: String, pinOk: Boolean): ActionResult {
        val state = snapshot()
        val profile = state.profile.copy(
            name = draftName.trim().ifEmpty { state.profile.name },
            gcash = gcash.trim().ifEmpty { state.profile.gcash },
        )
        if (pin.isNotEmpty() && !isPin(pin)) return ActionResult(false, "PIN must be 4 digits.")
        var working = trip
        if (memberId != "new") {
            val member = working.members.find { it.id == memberId } ?: return ActionResult(false, "Pick a seat.")
            if (seatStatus(member, state.authUid) == "locked") {
                val last4Ok = pin.isNotEmpty() && matchesGcashLast4(member.gcash, pin)
                if (!pinOk && !last4Ok) return ActionResult(false, if (pin.isNotEmpty()) "Wrong PIN." else "That seat is locked.")
                working = working.copy(members = working.members.map { if (it.id == memberId) it.copy(claimedByUid = null) else it })
            }
        }
        val priorIds = working.members.map { it.id }.toSet()
        val bound = bindSeat(working, memberId, profile, state.authUid, profile.name, profile.gcash)
        if (!bound.ok || bound.trip == null || bound.asId == null) {
            return ActionResult(false, when (bound.reason) {
                "missing-name" -> "Add your name."
                "max" -> "This trip is full."
                "locked" -> if (working.open) "That seat is locked." else "Self-add is closed. Ask the treasurer."
                else -> "Pick a seat."
            })
        }
        val nextTrip = if (bound.asId in priorIds) bound.trip else bound.trip.copy(
            members = bound.trip.members.map { if (it.id == bound.asId && it.joinedAt == null) it.copy(joinedAt = System.currentTimeMillis()) else it },
        )
        var pinHashes = state.pinHashes
        if (pin.isNotEmpty()) {
            pinHashes = pinHashes + (pinKey(bound.trip.id, bound.asId) to hashPin(pin, bound.trip.id + ":" + bound.asId))
        }
        set(upsertTrip(state, logSeatClaimed(nextTrip, bound.asId, nowTs(state)), bound.asId, bound.profile ?: profile, pinHashes))
        return ActionResult(true, "Seat claimed: ${memberName(bound.trip, bound.asId)}", bound.trip.id)
    }

    fun joinLakad(code: String, memberId: String, draft: OnboardDraft): ActionResult {
        val state = snapshot()
        return try {
            val incoming = importTrip(code)
            val profile = sanitizeProfile(draft.name, draft.gcash, draft.avatar, draft.bankNote)
            if (memberId == "new" && profile.name.isEmpty()) return ActionResult(false, "Add your name.")
            val bound = bindSeat(incoming, memberId, profile, state.authUid, profile.name, profile.gcash)
            val ts = nowTs(state)
            if (!bound.ok || bound.trip == null || bound.asId == null) {
                val fallback = claimMember(incoming, profile, memberId)
                set(upsertTrip(applyDraft(state, draft.copy(gcash = fallback.third.gcash)), logSeatClaimed(fallback.first, fallback.second, ts), fallback.second, fallback.third))
                return ActionResult(true, "Imported: ${fallback.first.name}", fallback.first.id)
            }
            set(upsertTrip(applyDraft(state, draft.copy(gcash = bound.profile?.gcash ?: profile.gcash, name = bound.profile?.name ?: profile.name)), logSeatClaimed(bound.trip, bound.asId, ts), bound.asId, bound.profile ?: profile))
            ActionResult(true, "Imported: ${bound.trip.name}", bound.trip.id)
        } catch (error: Exception) {
            ActionResult(false, importErrorMessage(error))
        }
    }

    fun resetSeatLockLocal(memberId: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        if (active.members.none { it.id == memberId }) return ActionResult(false, "Treasurer only.")
        val key = pinKey(active.id, memberId)
        val actor = memberOf(active, state.`as`)
        val targetName = memberName(active, memberId)
        val entry = EmergencyLogEntry(uid("em"), "lock_reset", actor.id, actor.name, "Reset device lock for $targetName", nowTs(state))
        set(
            withTrip(state, active.id) { trip ->
                logActivity(appendEmergencyLog(resetMemberLock(trip, memberId), entry), emergencyActivity(entry))
            }.copy(pinHashes = state.pinHashes - key),
        )
        return ActionResult(true, "Lock reset for $targetName")
    }

    fun loadDemo(draft: OnboardDraft? = null): ActionResult {
        val state = snapshot()
        val demo = seed()
        set(
            applyDraft(
                demo.copy(
                    lang = state.lang,
                    profile = if (state.profile.name.isNotEmpty()) state.profile else demo.profile,
                    persona = state.persona,
                    authUid = state.authUid,
                ),
                draft,
            ).copy(onboarded = true, showTestTools = true, dirtyIds = emptyList()),
        )
        return ActionResult(true, "Demo loaded")
    }

    fun replayOnboarding(): ActionResult {
        set(emptyState())
        return ActionResult(true, "Onboarding reset")
    }

    fun deleteTrip(tripId: String): ActionResult {
        val state = snapshot()
        val trip = state.lakads.find { it.id == tripId } ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, trip)) return ActionResult(false, "Treasurer only.")
        if (!getTripDeleteStatus(trip).canDelete) return ActionResult(false, "Settle this trip before deleting.")
        set(dropTrip(state, trip.id))
        if (!isSeedTripId(trip.id)) onDeleteRemote(trip.id)
        return ActionResult(true, "Deleted ${trip.name}")
    }

    fun hideTripFromHome(tripId: String): ActionResult {
        val state = snapshot()
        val trip = state.lakads.find { it.id == tripId } ?: return ActionResult(false, "Only members can hide a trip.")
        if (isTreasurer(state, trip)) return ActionResult(false, "Only members can hide a trip.")
        if (!canMemberLeaveTrip(trip, state.`as`)) return ActionResult(false, "Settle up before leaving this trip.")
        val hidden = if (trip.id in state.hiddenTripIds) state.hiddenTripIds else state.hiddenTripIds + trip.id
        set(dropTrip(state, trip.id, hidden))
        return ActionResult(true, "Hid ${trip.name}")
    }

    fun resetDemo(): ActionResult {
        val state = snapshot()
        set(seed().copy(lang = state.lang, profile = if (state.profile.name.isNotEmpty()) state.profile else seed().profile, persona = state.persona, authUid = state.authUid, onboarded = true, showTestTools = true, dirtyIds = emptyList()))
        return ActionResult(true, "Demo reset")
    }

    private fun applyPhoto(row: Expense, draft: ExpenseDraft) =
        if (!draft.photoUrl.isNullOrEmpty()) row.copy(photoUrl = draft.photoUrl, photoType = if (draft.photoType == "receipt") "receipt" else "memory")
        else row.copy(photoUrl = null, photoType = null)

    private fun withAudit(expense: Expense, ts: Long, by: String, auditNote: String, historyNote: String? = null): Pair<String, List<EditNote>> {
        val note = (historyNote ?: auditNote).take(140)
        return auditNote.take(140) to ((expense.edits ?: emptyList()) + EditNote(ts, by, note)).takeLast(50)
    }

    private fun applyPendingEdit(expense: Expense): Expense {
        val proposal = expense.pendingEdit ?: return expense.copy(pendingEdit = null)
        return expense.copy(
            title = proposal.title,
            amount = proposal.amount,
            sc = proposal.sc,
            payer = proposal.payer,
            method = proposal.method,
            ex = proposal.ex,
            items = proposal.items,
            pendingEdit = null,
            rejectionReason = null,
            splitVersion = proposal.splitVersion,
            participants = proposal.participants,
            customKind = proposal.customKind,
            custom = proposal.custom,
            payers = proposal.payers,
            treats = proposal.treats,
            discounts = proposal.discounts,
        )
    }

    fun addExpense(draft: ExpenseDraft): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Add people first.")
        if (active.members.isEmpty()) return ActionResult(false, "Add people first.")
        val parsed = draftToExpense(active, draft)
        if (parsed.second.isNotEmpty()) return ActionResult(false, draftErrorMessage(parsed.second))
        if (active.members.none { it.id == parsed.first.payer }) return ActionResult(false, "Who paid?")
        val auto = active.open || isTreasurer(state, active)
        val ts = nowTs(state)
        val expense = applyPhoto(parsed.first.toExpense(uid("e"), state.`as`, if (auto) "approved" else "pending", ts), draft)
        set(withTrip(state, active.id) { trip ->
            logActivity(trip.copy(expenses = trip.expenses + expense), expenseAddedActivity(expense, memberName(trip, state.`as`), state.`as`))
        })
        return if (auto) ActionResult(true, "Expense added") else ActionResult(true, "Waiting on ${memberName(active, active.treasurer)}'s approval.")
    }

    fun editExpense(id: String, draft: ExpenseDraft): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        val existing = active.expenses.find { it.id == id } ?: return ActionResult(false, "Treasurer only.")
        if (!canEditExpense(state, active, existing)) return ActionResult(false, "Treasurer only.")
        val parsed = draftToExpense(active, draft, existing)
        if (parsed.second.isNotEmpty()) return ActionResult(false, draftErrorMessage(parsed.second))
        val direct = active.open || isTreasurer(state, active)
        val ts = nowTs(state)
        val editor = memberName(active, state.`as`)
        val typed = draft.note.trim()
        val oldAmount = totalOf(existing)
        val newAmount = totalOf(parsed.first.toExpense(existing.id, existing.addedBy, existing.status, ts))
        set(withTrip(state, active.id) { item ->
            val next = item.copy(expenses = item.expenses.map { expense ->
                if (expense.id != id || !canEditExpense(state, item, expense)) return@map expense
                val liveDirect = item.open || state.`as` == item.treasurer
                if (liveDirect) {
                    val audit = withAudit(expense, ts, state.`as`, "Edited by $editor", typed.ifEmpty { null })
                    applyPhoto(parsed.first.toExpense(expense.id, expense.addedBy, "approved", ts).copy(pendingEdit = null, rejectionReason = null, auditNote = audit.first, edits = audit.second, at = expense.at), draft)
                } else if (expense.status == "approved") {
                    val proposal = parsed.first
                    val audit = withAudit(expense, ts, state.`as`, "Edit proposed by $editor", typed.ifEmpty { null })
                    applyPhoto(
                        expense.copy(
                            pendingEdit = ExpenseEditProposal(
                                proposal.title, proposal.amount, proposal.sc, proposal.payer, proposal.method, proposal.ex, proposal.items,
                                state.`as`, ts, proposal.splitVersion, proposal.participants, proposal.customKind, proposal.custom, proposal.payers, proposal.treats, proposal.discounts,
                            ),
                            auditNote = audit.first,
                            edits = audit.second,
                        ),
                        draft,
                    )
                } else {
                    val audit = withAudit(expense, ts, state.`as`, "Resubmitted by $editor", typed.ifEmpty { null })
                    applyPhoto(parsed.first.toExpense(expense.id, expense.addedBy, "pending", ts).copy(pendingEdit = null, rejectionReason = null, auditNote = audit.first, edits = audit.second, at = expense.at), draft)
                }
            })
            logActivity(next, expenseEditedActivity(existing, editor, state.`as`, oldAmount, newAmount, ts))
        })
        if (direct) return ActionResult(true, "Updated")
        if (existing.status == "approved") return ActionResult(true, "Edit sent to ${memberName(active, active.treasurer)}")
        return ActionResult(true, "Resubmitted")
    }

    fun approveExpense(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val existing = active.expenses.find { it.id == id && it.status == "pending" } ?: return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(expenses = trip.expenses.map { if (it.id == id && it.status == "pending") it.copy(status = "approved", rejectionReason = null, pendingEdit = null, ts = ts) else it }),
                expenseApprovedActivity(existing, memberName(trip, state.`as`), state.`as`, ts),
            )
        })
        return ActionResult(true, "Approved")
    }

    fun approveAllPending(): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        if (active.expenses.none { it.status == "pending" }) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            val actor = memberName(trip, state.`as`)
            var next = trip.copy(expenses = trip.expenses.map {
                if (it.status == "pending") it.copy(status = "approved", rejectionReason = null, pendingEdit = null, ts = ts) else it
            })
            trip.expenses.filter { it.status == "pending" }.forEach { expense ->
                next = logActivity(next, expenseApprovedActivity(expense, actor, state.`as`, ts))
            }
            next
        })
        return ActionResult(true, "Approved")
    }

    fun rejectExpense(id: String, reason: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val reasonText = reason.trim().take(80)
        val existing = active.expenses.find { it.id == id && it.status == "pending" }
        if (reasonText.isEmpty() || existing == null) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(expenses = trip.expenses.map { expense ->
                    if (expense.id != id || expense.status != "pending") expense
                    else {
                        val audit = withAudit(expense, ts, state.`as`, "Returned: $reasonText")
                        expense.copy(status = "rejected", rejectionReason = reasonText, pendingEdit = null, auditNote = audit.first, edits = audit.second)
                    }
                }),
                expenseRejectedActivity(existing, memberName(trip, state.`as`), state.`as`, reasonText, ts),
            )
        })
        return ActionResult(true, "Returned for revision")
    }

    fun approveEdit(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val existing = active.expenses.find { it.id == id && it.pendingEdit != null } ?: return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        val oldAmount = totalOf(existing)
        val newAmount = totalOf(existing.copy(amount = existing.pendingEdit!!.amount, sc = existing.pendingEdit.sc, discounts = existing.pendingEdit.discounts))
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(expenses = trip.expenses.map { expense ->
                    if (expense.id != id || expense.pendingEdit == null) expense
                    else {
                        val audit = withAudit(expense, ts, state.`as`, "Edit by ${memberName(active, expense.pendingEdit.editedBy)} approved by ${memberName(active, state.`as`)}")
                        applyPendingEdit(expense).copy(status = "approved", auditNote = audit.first, edits = audit.second)
                    }
                }),
                expenseEditedActivity(existing, memberName(trip, state.`as`), state.`as`, oldAmount, newAmount, ts),
            )
        })
        return ActionResult(true, "Edit approved")
    }

    fun rejectEdit(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val existing = active.expenses.find { it.id == id && it.pendingEdit != null } ?: return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(expenses = trip.expenses.map { expense ->
                    if (expense.id != id || expense.pendingEdit == null) expense
                    else {
                        val audit = withAudit(expense, ts, state.`as`, "Edit rejected — kept original approved bill")
                        expense.copy(pendingEdit = null, auditNote = audit.first, edits = audit.second)
                    }
                }),
                expenseRejectedActivity(existing, memberName(trip, state.`as`), state.`as`, "kept original approved bill", ts),
            )
        })
        return ActionResult(true, "Kept original bill")
    }

    fun deleteExpense(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        val expense = active.expenses.find { it.id == id }
        val ownPending = expense != null && expense.addedBy == state.`as` && expense.status == "pending"
        val ownRejected = expense != null && expense.addedBy == state.`as` && expense.status == "rejected"
        if (!isTreasurer(state, active) && !ownPending && !ownRejected) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            val gone = trip.expenses.find { it.id == id }
            val next = if (gone != null) logActivity(trip, expenseDeletedActivity(gone, memberName(trip, state.`as`), state.`as`, ts)) else trip
            omitExpense(next, id)
        })
        return ActionResult(true, if (ownPending) "Withdrawn" else "Deleted")
    }

    fun markPaid(from: String, to: String, amount: Long): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!canMarkTransferSent(state.`as`, active.treasurer, from, to)) return ActionResult(false, "Treasurer only.")
        if (active.payments.any { it.status == "sent" && it.from == from && it.to == to }) return ActionResult(false, "Treasurer only.")
        val stamp = nowTs(state)
        val payment = Payment(uid("p"), from, to, amount, "sent", stamp, daysOwed(active, from, stamp))
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(payments = trip.payments + payment.copy(daysLate = daysOwed(trip, from, stamp)), nudges = resolvePairNudges(trip.nudges, from, to, trip.treasurer)),
                paymentSentActivity(trip, payment),
            )
        })
        return ActionResult(true, "Marked sent to ${memberName(active, to)}")
    }

    fun confirmPayment(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        val payment = active.payments.find { it.id == id && it.status == "sent" } ?: return ActionResult(false, "Treasurer only.")
        if (state.`as` != payment.to && !isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        val confirmed = payment.copy(status = "confirmed", ts = ts)
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(payments = trip.payments.map { if (it.id == id) confirmed else it }, nudges = resolvePairNudges(trip.nudges, payment.from, payment.to, trip.treasurer)),
                paymentConfirmedActivity(trip, confirmed, state.`as`),
            )
        })
        return ActionResult(true, "Confirmed ${memberName(active, payment.from)}")
    }

    fun sendNudge(debtorId: String, creditorId: String, amount: Long, persona: String, message: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!canNudgeTransfer(state.`as`, active.treasurer, debtorId, creditorId)) return ActionResult(false, "Treasurer only.")
        if (active.members.none { it.id == debtorId } || active.members.none { it.id == creditorId } || debtorId == creditorId) return ActionResult(false, "Treasurer only.")
        val now = nowTs(state)
        if (hasCooldownNudge(active.nudges, debtorId, creditorId, active.treasurer, now)) return ActionResult(false, "Already nudged. Wait a bit.")
        if (active.payments.any { it.status == "sent" && it.from == debtorId && it.to == creditorId }) return ActionResult(false, "Already nudged. Wait a bit.")
        val tone = if (persona in PERSONAS) persona else state.persona
        set(withTrip(state, active.id) { trip ->
            trip.copy(nudges = (trip.nudges ?: emptyList()) + Nudge(uid("n"), state.`as`, debtorId, amount, tone, message.trim().take(800), now, false, "unread"))
        })
        return ActionResult(true, "Nudge sent to ${memberName(active, debtorId)}")
    }

    fun resolveNudge(id: String, status: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        val nudge = active.nudges?.find { it.id == id } ?: return ActionResult(false, "Treasurer only.")
        if (state.`as` != nudge.to && !isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        set(withTrip(state, active.id) { trip ->
            val next = trip.copy(nudges = (trip.nudges ?: emptyList()).map { if (it.id == id) applyNudgeResolution(it, status) else it })
            if (status == "seen_zoned") logActivity(next, seenZonedActivity(trip, nudge.copy(ts = nowTs(state)))) else next
        })
        return ActionResult(true, if (status == "seen_zoned") "Seen-zoned" else "Marked read")
    }

    fun undoPayment(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Cannot undo that payment.")
        val payment = active.payments.find { it.id == id } ?: return ActionResult(false, "Cannot undo that payment.")
        val now = nowTs(state)
        val fakeNews = if (canRevertConfirmed(state.`as`, active, payment)) makeFakeNewsNudge(active, payment, state.`as`, state.persona, now) else null
        val result = applyUndoPayment(active, payment, state.`as`, now, fakeNews) ?: return ActionResult(false, "Cannot undo that payment.")
        set(withTrip(state, active.id) { result.second })
        return ActionResult(true, if (result.third == "revert") "Reverted ${memberName(active, payment.from)}" else "Payment undone")
    }

    fun addMember(name: String, gcash: String, lateComer: Boolean = false): ActionResult {
        val state = snapshot()
        val trimmed = titleCaseName(name)
        if (trimmed.isEmpty()) return ActionResult(false, "Add a member name.")
        val number = sanitizeGcash(gcash)
        if (!isValidGcash(number)) return ActionResult(false, "That GCash number looks off.")
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        if (activeMembers(active).size >= 60) return ActionResult(false, "This trip is full.")
        findTakenMember(activeMembers(active), trimmed)?.let { return ActionResult(false, takenNicknameMessage(it.name, it.id == active.treasurer)) }
        val memberId = uid("m")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            val rostered = trip.copy(members = trip.members + Member(memberId, trimmed, number, joinedAt = if (lateComer && trip.expenses.isNotEmpty()) ts else null))
            logActivity(rostered, membersAddedActivity(memberName(trip, state.`as`), state.`as`, listOf(trimmed), memberId, ts))
        })
        return ActionResult(true, "Added $trimmed")
    }

    fun editMember(id: String, name: String, gcash: String): ActionResult {
        val state = snapshot()
        val trimmed = titleCaseName(name)
        if (trimmed.isEmpty()) return ActionResult(false, "Add a member name.")
        val number = sanitizeGcash(gcash)
        if (!isValidGcash(number)) return ActionResult(false, "That GCash number looks off.")
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active) && state.`as` != id) return ActionResult(false, "Treasurer only.")
        if (activeMembers(active).none { it.id == id }) return ActionResult(false, "Treasurer only.")
        findTakenMember(activeMembers(active), trimmed, id)?.let { return ActionResult(false, takenNicknameMessage(it.name, it.id == active.treasurer)) }
        val previous = memberOf(active, id)
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            val next = trip.copy(members = trip.members.map { if (it.id == id) it.copy(name = trimmed, gcash = number) else it })
            if (previous.name == trimmed) next else logActivity(next, memberRenamedActivity(memberName(trip, state.`as`), state.`as`, previous.name, trimmed, id, ts))
        })
        return ActionResult(true, "Saved")
    }

    fun removeMember(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        if (!memberCanRemove(active, id)) return ActionResult(false, "That member cannot leave yet.")
        val name = memberOf(active, id).name
        val ts = nowTs(state)
        set(
            withTrip(state, active.id) { trip ->
                logActivity(trip.copy(members = trip.members.map { if (it.id == id) it.copy(leftAt = ts) else it }), memberRemovedActivity(memberName(trip, state.`as`), state.`as`, name, id, ts))
            }.copy(pinHashes = state.pinHashes - pinKey(active.id, id), `as` = if (state.`as` == id) active.treasurer else state.`as`),
        )
        return ActionResult(true, "Removed $name")
    }

    fun setGcash(gcash: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val number = sanitizeGcash(gcash)
        if (!isValidGcash(number)) return ActionResult(false, "That GCash number looks off.")
        set(withTrip(state, active.id) { it.copy(gcash = number) })
        return ActionResult(true, "Trip GCash saved")
    }

    fun renameTrip(name: String): ActionResult {
        val state = snapshot()
        val trimmed = name.trim().take(80)
        if (trimmed.isEmpty()) return ActionResult(false, "Give this trip a name.")
        val active = activeTrip(state) ?: return ActionResult(false, "Give this trip a name.")
        set(withTrip(state, active.id) { it.copy(name = trimmed) })
        return ActionResult(true, "Saved")
    }

    fun setTripPhotos(cover: String?, wrapped: List<String>?, tripId: String? = null): ActionResult {
        val state = snapshot()
        val id = tripId ?: activeTrip(state)?.id ?: return ActionResult(false, "Add people first.")
        if (state.lakads.none { it.id == id }) return ActionResult(false, "Add people first.")
        set(withTrip(state, id) { trip ->
            val photos = (wrapped ?: trip.wrappedPhotos ?: emptyList()).filter { it.isNotEmpty() }.take(4)
            val nextCover = cover ?: trip.coverPhotoUrl ?: photos.firstOrNull()
            trip.copy(coverPhotoUrl = nextCover, wrappedPhotos = photos.ifEmpty { null })
        })
        return ActionResult(true, "Saved")
    }

    fun setOpen(open: Boolean): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip ->
            logActivity(
                trip.copy(
                    open = open,
                    expenses = if (!open) trip.expenses else trip.expenses.map { expense ->
                        when {
                            expense.status == "rejected" -> expense
                            expense.pendingEdit != null -> {
                                val audit = withAudit(expense, ts, state.`as`, "Edit applied when trip opened")
                                applyPendingEdit(expense).copy(status = "approved", auditNote = audit.first, edits = audit.second)
                            }
                            expense.status == "pending" -> expense.copy(status = "approved", rejectionReason = null, pendingEdit = null, ts = ts)
                            else -> expense
                        }
                    },
                ),
                openModeActivity(memberName(trip, state.`as`), state.`as`, open, ts),
            )
        })
        return ActionResult(true, if (open) "Open Mode on" else "Approval Mode on")
    }

    fun setRoundTo(roundTo: Int): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active)) return ActionResult(false, "Treasurer only.")
        val ts = nowTs(state)
        set(withTrip(state, active.id) { trip -> logActivity(trip.copy(roundTo = roundTo), roundToActivity(memberName(trip, state.`as`), state.`as`, roundTo, ts)) })
        return ActionResult(true, "Saved")
    }

    fun handoff(id: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (!isTreasurer(state, active) || active.members.none { it.id == id }) return ActionResult(false, "Treasurer only.")
        val outgoing = memberOf(active, active.treasurer)
        val incoming = memberOf(active, id)
        val entry = EmergencyLogEntry(uid("em"), "crown_passed", outgoing.id, outgoing.name, "Passed crown to ${incoming.name}", nowTs(state))
        set(withTrip(state, active.id) { trip -> logActivity(appendEmergencyLog(trip.copy(treasurer = id), entry), emergencyActivity(entry)) })
        return ActionResult(true, "Crown passed to ${incoming.name}")
    }

    fun ackCrownPass(): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        val entry = unackedCrownPass(active, state.`as`) ?: return ActionResult(true, "")
        set(withTrip(state, active.id) { ackEmergencyLog(it, entry.id) })
        return ActionResult(true, "")
    }

    fun emergencyTakeover(newMemberId: String, reason: String): ActionResult {
        val state = snapshot()
        val active = activeTrip(state) ?: return ActionResult(false, "Treasurer only.")
        if (active.members.none { it.id == state.`as` }) return ActionResult(false, "Join the trip first.")
        if (state.`as` == active.treasurer) return ActionResult(false, "You are already treasurer.")
        if (newMemberId.isEmpty() || active.members.none { it.id == newMemberId }) return ActionResult(false, "Pick a member.")
        if (newMemberId == active.treasurer) return ActionResult(false, "You are already treasurer.")
        val trimmed = reason.trim()
        if (trimmed.isEmpty()) return ActionResult(false, "Add a reason.")
        val incoming = memberOf(active, newMemberId)
        val entry = EmergencyLogEntry(uid("em"), "treasurer_takeover", incoming.id, incoming.name, "Emergency takeover due to unresponsive treasurer — ${trimmed.take(180)}", nowTs(state))
        set(withTrip(state, active.id) { trip -> logActivity(appendEmergencyLog(trip.copy(treasurer = newMemberId), entry), emergencyActivity(entry)) })
        if (!isSeedTripId(active.id)) onBroadcastTakeover(active.id, newMemberId, entry)
        return ActionResult(true, "${incoming.name} is treasurer now")
    }

    fun setPersona(persona: String) = update { it.copy(persona = if (persona in PERSONAS) persona else it.persona) }
    fun setScreenshotMode(on: Boolean) = update { it.copy(screenshotMode = on) }

    fun importCode(code: String): ActionResult {
        val state = snapshot()
        return try {
            val incoming = importTrip(code)
            val known = if (state.profile.name.trim().isNotEmpty()) incoming.members.find { it.name.trim().equals(state.profile.name.trim(), true) } else null
            val bound = known?.let { bindSeat(incoming, it.id, state.profile, state.authUid, gcash = state.profile.gcash) }
            val trip = if (bound?.ok == true && bound.trip != null) bound.trip else incoming
            val asId = if (bound?.ok == true && bound.asId != null) bound.asId else state.`as`
            val existed = state.lakads.any { it.id == incoming.id }
            set(upsertTrip(state, trip, asId, if (bound?.ok == true) bound.profile ?: state.profile else state.profile))
            ActionResult(true, (if (existed) "Updated" else "Imported") + ": ${incoming.name}", trip.id)
        } catch (error: Exception) {
            ActionResult(false, importErrorMessage(error))
        }
    }
}
