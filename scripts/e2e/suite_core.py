"""Core E2E scenarios: member removal, realtime sync, join flows, conflicts."""
from __future__ import annotations

import copy
import re
import sys
import time
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from playwright.sync_api import sync_playwright

from harness import (
    APP_URL,
    E2E_PREFIX,
    ApiError,
    TestUser,
    add_expense_via_ui,
    add_member_via_ui,
    app_state,
    cleanup_stale_e2e,
    delete_trip,
    get_trip,
    get_trip_payload,
    go_tab,
    goto_app,
    join_via_code,
    new_context,
    new_page,
    page_errors,
    remove_member_via_ui,
    rest,
    screenshot,
    trip_in_state,
    user_rest,
    wait_for,
    wait_local_trip,
    wait_trip_in_db,
)


def _tag() -> str:
    return uuid.uuid4().hex[:6]


def _member(payload: dict, name: str) -> dict | None:
    for m in payload.get("members", []):
        if str(m.get("name", "")).strip().lower() == name.lower():
            return m
    return None


def test_member_add_remove_access(browser) -> None:
    u1 = TestUser.create("T1 Treas")
    u2 = TestUser.create("T1 Bea")
    ctx1 = ctx2 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Member {_tag()}"
        trip_id = __import__("harness").create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]

        add_member_via_ui(p1, "Bea")
        add_member_via_ui(p1, "Cee")
        payload = wait_trip_in_db(trip_id, lambda p: len([m for m in p["members"] if not m.get("leftAt")]) == 3)
        assert _member(payload, "Bea"), "Bea missing from DB payload"
        assert _member(payload, "Cee"), "Cee missing from DB payload"

        ctx2, p2, joined_id = join_via_code(browser, u2, code, "Bea")
        assert joined_id == trip_id, f"U2 landed on {joined_id}, expected {trip_id}"
        db = wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)
        bea = _member(db, "Bea")
        assert bea["claimedByUid"] == u2.uid

        # Roster on treasurer shows Bea joined.
        go_tab(p1, "Friends")
        p1.get_by_text("Joined", exact=True).first.wait_for(state="visible", timeout=10000)

        # Remove Bea with undo first: DB must stay unchanged while the 5s window is open.
        remove_member_via_ui(p1, "Bea", wait_done=False)
        undo = p1.get_by_role("button", name="Undo", exact=True)
        undo.wait_for(state="visible", timeout=5000)
        p1.wait_for_timeout(700)
        db_mid = get_trip_payload(trip_id)
        assert _member(db_mid, "Bea").get("leftAt") in (None, ""), "leftAt set before undo window elapsed"
        assert p1.get_by_role("button", name="Bea", exact=True).count() == 0, "Removed row still visible during undo window"
        undo.click()
        p1.wait_for_timeout(5500)
        assert _member(get_trip_payload(trip_id), "Bea").get("leftAt") in (None, ""), "Undo did not cancel removal"
        assert trip_in_state(p2, trip_id) is not None, "U2 lost trip after undone removal"

        # Now remove Bea for real (no undo).
        remove_member_via_ui(p1, "Bea", wait_done=False)
        db_removed = wait_trip_in_db(
            trip_id, lambda p: bool(_member(p, "Bea") and _member(p, "Bea").get("leftAt")), timeout=12
        )
        left_at = _member(db_removed, "Bea")["leftAt"]
        assert left_at, "Bea.leftAt not persisted after 5s"

        # U2 device receives removal over realtime and drops the trip.
        wait_for(
            lambda: trip_in_state(p2, trip_id) is None and trip_id in app_state(p2).get("hiddenTripIds", []),
            timeout=12,
            desc="U2 trip hidden after removal",
        )
        p2.wait_for_timeout(500)
        body = p2.inner_text("body")
        assert name not in body, "Removed member can still see trip content on open page"

        # Reopening the trip deep link as the removed member must not expose trip data.
        goto_app(p2, f"/lakad/{trip_id}")
        wait_for(lambda: p2.url.rstrip("/").endswith("localhost:3000") or p2.url.endswith("/"), timeout=15, desc="removed member redirected home")
        p2.wait_for_timeout(600)
        assert name not in p2.inner_text("body"), "Removed member sees trip after deep-link reload"
        assert trip_in_state(p2, trip_id) is None, "Removed trip re-entered local state via deep link"

        # Removed member cannot mutate the trip via API (RLS update/delete denied).
        before = get_trip_payload(trip_id)
        hacked = copy.deepcopy(before)
        hacked["name"] = "HACKED BY REMOVED MEMBER"
        try:
            user_rest(u2, f"/lakads?id=eq.{trip_id}", method="PATCH", data={"payload": hacked})
        except ApiError:
            pass
        after = get_trip_payload(trip_id)
        assert after["name"] == before["name"], "Removed member update was accepted by RLS!"
        try:
            user_rest(u2, f"/lakads?id=eq.{trip_id}", method="DELETE")
        except ApiError:
            pass
        assert get_trip_payload(trip_id) is not None, "Removed member deleted the trip via RLS!"

        # Removed member opens the join code again: sees why they were removed and
        # requests a new seat; the treasurer creates it, and the join page follows.
        old_bea = next(m for m in db_removed["members"] if m.get("name") == "Bea" and m.get("leftAt"))
        goto_app(p2, f"/join/{code}")
        p2.get_by_text("The treasurer removed you from this trip").wait_for(state="visible", timeout=20000)
        assert p2.get_by_role("button", name=re.compile("^Wala ako sa listahan")).count() == 0, "Removed member still sees self-add"
        p2.get_by_role("button", name="Request a new seat", exact=True).click()
        wait_trip_in_db(
            trip_id,
            lambda p: any(
                r.get("requesterUid") == u2.uid and r.get("status") == "pending"
                for r in p.get("seatRequests", [])
            ),
            timeout=15,
        )
        p2.get_by_text("Seat request sent. Waiting for the treasurer to create your new seat.").wait_for(
            state="visible", timeout=10000
        )

        create_seat = p1.get_by_role("button", name="Create new seat", exact=True)
        create_seat.wait_for(state="visible", timeout=15000)
        create_seat.click()
        db_rejoined = wait_trip_in_db(
            trip_id,
            lambda p: any(
                m.get("id") != old_bea["id"]
                and m.get("name") == "Bea"
                and m.get("claimedByUid") == u2.uid
                and not m.get("leftAt")
                for m in p["members"]
            ),
            timeout=15,
        )
        new_bea = next(
            m
            for m in db_rejoined["members"]
            if m.get("id") != old_bea["id"] and m.get("name") == "Bea" and not m.get("leftAt")
        )
        assert new_bea["claimedByUid"] == u2.uid
        kept_tombstone = next(m for m in db_rejoined["members"] if m.get("id") == old_bea["id"])
        assert kept_tombstone.get("leftAt") == left_at, "Old removed tombstone changed on rejoin"
        assert any(
            r.get("requesterUid") == u2.uid and r.get("status") == "approved"
            for r in db_rejoined.get("seatRequests", [])
        ), "Seat request was not approved"

        p2.wait_for_url(re.compile(r".*/lakad/[^/?#]+"), timeout=25000)
        assert f"/lakad/{trip_id}" in p2.url, f"Rejoined member landed on {p2.url}"
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: any(m.get("id") == new_bea["id"] and not m.get("leftAt") for m in tr.get("members", [])),
            timeout=20,
        )
        assert trip_id not in app_state(p2).get("hiddenTripIds", []), "Rejoined trip stayed hidden"
        assert name in p2.inner_text("body"), "Rejoined member cannot see trip content"
        p2.wait_for_timeout(400)

        # Treasurer adds an expense: Cee now has a balance and cannot be removed.
        go_tab(p1, "Expense")
        add_expense_via_ui(p1, "Boat", "500")
        wait_trip_in_db(trip_id, lambda p: any(e["title"] == "Boat" for e in p["expenses"]))
        go_tab(p1, "Friends")
        p1.get_by_role("button", name="Cee", exact=True).click()
        dialog = __import__("harness").active_drawer(p1)
        dialog.wait_for(state="visible", timeout=6000)
        dialog.get_by_role("button", name="Remove", exact=True).click()
        p1.get_by_text(re.compile("Can't remove")).wait_for(state="visible", timeout=5000)
        p1.wait_for_timeout(1200)
        db_after = get_trip_payload(trip_id)
        assert _member(db_after, "Cee").get("leftAt") in (None, ""), "Member with balance was removed"
        assert p1.get_by_role("button", name="Cee", exact=True).count() == 1, "Cee disappeared despite blocked removal"

        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"member console/page errors: {page_errors(p2)}"
    except Exception:
        if ctx1:
            try:
                screenshot(ctx1.pages[0], "member_remove_fail_p1")
            except Exception:
                pass
        if ctx2:
            try:
                screenshot(ctx2.pages[0], "member_remove_fail_p2")
            except Exception:
                pass
        raise
    finally:
        for ctx in (ctx1, ctx2):
            try:
                if ctx:
                    ctx.close()
            except Exception:
                pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()
        u2.delete()


def test_realtime_sync_latency(browser) -> None:
    u1 = TestUser.create("T2 Treas")
    u2 = TestUser.create("T2 Bea")
    ctx1 = ctx2 = None
    trip_id = ""
    timings: list[str] = []
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Realtime {_tag()}"
        trip_id = __import__("harness").create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        ctx2, p2, _ = join_via_code(browser, u2, code, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)
        go_tab(p1, "Expense")

        # Close the trip so a non-treasurer's expense needs approval.
        from harness import patch_trip_payload

        payload_open = get_trip_payload(trip_id)
        payload_open["open"] = False
        patch_trip_payload(trip_id, payload_open)
        wait_local_trip(p2, trip_id, lambda tr: tr.get("open") is False, timeout=12)
        wait_local_trip(p1, trip_id, lambda tr: tr.get("open") is False, timeout=12)

        # U1 logs approved expense -> U2 should see it via Realtime quickly.
        t0 = time.time()
        add_expense_via_ui(p1, "Boat", "500")
        p2.get_by_text("Boat", exact=True).first.wait_for(state="visible", timeout=7000)
        dt1 = time.time() - t0
        timings.append(f"U1->U2 expense {dt1:.2f}s")
        assert dt1 < 4.0, f"Realtime expense propagation too slow: {dt1:.2f}s"
        wait_local_trip(p2, trip_id, lambda tr: any(e["title"] == "Boat" for e in tr["expenses"]), timeout=3)

        # U2 (non-treasurer) submits pending expense -> U1 sees pending within 4s.
        t0 = time.time()
        add_expense_via_ui(p2, "Merienda", "200")
        p1.get_by_text("Merienda", exact=True).first.wait_for(state="visible", timeout=7000)
        dt2 = time.time() - t0
        timings.append(f"U2->U1 pending {dt2:.2f}s")
        assert dt2 < 4.0, f"Realtime pending expense propagation too slow: {dt2:.2f}s"
        wait_trip_in_db(
            trip_id,
            lambda p: any(e["title"] == "Merienda" and e["status"] == "pending" for e in p["expenses"]),
        )

        # U1 approves -> U2 sees approved status in state quickly.
        t0 = time.time()
        p1.get_by_role("button", name="Approve", exact=True).first.click()
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: any(e["title"] == "Merienda" and e["status"] == "approved" for e in tr["expenses"]),
            timeout=7,
        )
        dt3 = time.time() - t0
        timings.append(f"U1 approve->U2 {dt3:.2f}s")
        assert dt3 < 4.0, f"Approval propagation too slow: {dt3:.2f}s"

        # Approve does not duplicate per-device state; DB has exactly two expenses.
        payload = wait_trip_in_db(trip_id, lambda p: all(e["status"] == "approved" for e in p["expenses"]))
        titles = sorted(e["title"] for e in payload["expenses"])
        assert titles == ["Boat", "Merienda"], f"Unexpected DB expenses: {titles}"
        u2_state = app_state(p2)
        local_trip = trip_in_state(p2, trip_id)
        assert local_trip and len(local_trip["expenses"]) == 2, "U2 expense count mismatch after sync"

        # Home list pulls the latest trip (no stale cache).
        goto_app(p2, "/")
        p2.get_by_text(name, exact=True).first.wait_for(state="visible", timeout=10000)
        # U1's local state and DB converged on same updatedAt/payload.
        wait_for(
            lambda: sorted(e["title"] for e in (get_trip_payload(trip_id) or {}).get("expenses", [])) == ["Boat", "Merienda"],
            timeout=10,
            desc="DB convergence",
        )

        print("   timings:", "; ".join(timings))
        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"member console/page errors: {page_errors(p2)}"
    finally:
        for ctx in (ctx1, ctx2):
            try:
                if ctx:
                    ctx.close()
            except Exception:
                pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()
        u2.delete()


def test_join_code_expenses_and_lock(browser) -> None:
    u1 = TestUser.create("T3 Treas")
    u2 = TestUser.create("T3 Bea")
    u3 = TestUser.create("T3 Cee")
    ctx1 = ctx2 = ctx3 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Join {_tag()}"
        trip_id = __import__("harness").create_trip_via_ui(p1, u1, name)
        row = get_trip(trip_id)
        code = row["join_code"]
        join_code = row["payload"]["joinCode"]
        assert join_code == code

        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        go_tab(p1, "Expense")
        add_expense_via_ui(p1, "Boat", "500")
        wait_trip_in_db(trip_id, lambda p: any(e["title"] == "Boat" for e in p["expenses"]))

        # Join via lower-case code (link/QR normalization) and check immediate visibility.
        t0 = time.time()
        ctx2, p2, joined = join_via_code(browser, u2, code.lower(), "Bea")
        assert joined == trip_id
        p2.get_by_text("Boat", exact=True).first.wait_for(state="visible", timeout=2500)
        dt = time.time() - t0
        print(f"   join + first expense visible {dt:.2f}s")
        trip_local = trip_in_state(p2, trip_id)
        assert trip_local and any(e["title"] == "Boat" for e in trip_local["expenses"]), "Expense missing immediately after join"
        assert len(trip_local["expenses"]) == 1
        assert _member(get_trip_payload(trip_id), "Bea")["claimedByUid"] == u2.uid

        # QR invite sheet renders a real QR code for the join URL.
        p1.get_by_text(join_code, exact=True).first.click()
        p1.get_by_role("button", name=re.compile("Share invite|Copy invite")).first.wait_for(state="visible", timeout=8000)
        svg = p1.locator('svg[role="img"]').first
        svg.wait_for(state="visible", timeout=8000)
        view_box = svg.get_attribute("viewBox") or ""
        assert view_box and view_box != "0 0 1 1", f"QR not rendered: viewBox={view_box!r}"
        path_d = svg.locator("path").first.get_attribute("d") or ""
        assert len(path_d) > 50, "QR path data too small"
        assert join_code in p1.inner_text("body"), "Join code missing from invite sheet"
        p1.keyboard.press("Escape")
        p1.wait_for_timeout(400)

        # Unknown join code shows friendly error.
        goto_app(p1, "/join/ZZZZ-99")
        p1.get_by_text("No trip with that code. Check the link.").wait_for(state="visible", timeout=12000)
        goto_app(p1, f"/lakad/{trip_id}")
        p1.get_by_role("button", name="Friends", exact=True).wait_for(state="visible", timeout=15000)

        # U3 tries to claim Bea's already-claimed seat -> locked, asks for PIN/last4.
        ctx3, p3 = new_page(browser, u3)
        goto_app(p3, f"/join/{code}")
        p3.get_by_text("Who are you in this group?").wait_for(state="visible", timeout=15000)
        p3.get_by_role("button", name=re.compile("^Bea")).first.click()
        p3.locator("#join-pin").wait_for(state="visible", timeout=6000)
        assert "This seat is claimed" in p3.inner_text("body"), "Locked seat did not show recovery prompt"

        # U1 resets Bea's seat lock; U3's open join page refreshes automatically and can claim.
        go_tab(p1, "Friends")
        # Roster order: treasurer first, Bea second; only claimed seats show a lock.
        p1.get_by_role("button", name="Reset Lock").nth(1).click()
        dialog = __import__("harness").active_drawer(p1)
        dialog.wait_for(state="visible", timeout=6000)
        dialog.get_by_role("button", name="Save", exact=True).click()
        wait_trip_in_db(trip_id, lambda p: not _member(p, "Bea").get("claimedByUid"), timeout=12)

        wait_for(
            lambda: p3.get_by_role("button", name=re.compile("^Bea")).count() > 0
            and p3.get_by_text("This seat is claimed").count() == 0,
            timeout=10,
            desc="U3 join page refreshes after lock reset",
        )
        p3.get_by_role("button", name=re.compile("^Bea")).first.click()
        p3.locator("#join-gcash").wait_for(state="visible", timeout=8000)
        p3.locator("#join-gcash").fill("09175552222")
        p3.get_by_role("button", name=re.compile("Join the trip as|Pasok sa Lakad")).click()
        p3.wait_for_url(re.compile(r".*/lakad/[^/?#]+"), timeout=15000)
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u3.uid, timeout=12)
        p3.get_by_text("Boat", exact=True).first.wait_for(state="visible", timeout=4000)

        # U2 (displaced) should lose the trip once claim changes owner (poll fallback
        # handles it because RLS blocks Realtime for no-longer-members).
        wait_for(lambda: trip_in_state(p2, trip_id) is None, timeout=15, desc="displaced member loses trip")
        assert trip_id in app_state(p2).get("hiddenTripIds", []), "displaced trip not hidden locally"
        p2.wait_for_timeout(500)
        assert name not in p2.inner_text("body"), "displaced member still sees trip content"
        goto_app(p2, f"/lakad/{trip_id}")
        wait_for(lambda: p2.url.rstrip("/") == APP_URL, timeout=15, desc="displaced member redirected home on deep link")
        p2.wait_for_timeout(500)
        assert name not in p2.inner_text("body"), "displaced member sees trip after deep-link reload"

        # Displaced member cannot write to the trip either.
        snapshot = get_trip_payload(trip_id)
        hacked2 = copy.deepcopy(snapshot)
        hacked2["name"] = "HACKED BY DISPLACED MEMBER"
        try:
            user_rest(u2, f"/lakads?id=eq.{trip_id}", method="PATCH", data={"payload": hacked2})
        except ApiError:
            pass
        assert get_trip_payload(trip_id)["name"] == snapshot["name"], "Displaced member write accepted by RLS!"
    finally:
        for ctx in (ctx1, ctx2, ctx3):
            try:
                if ctx:
                    ctx.close()
            except Exception:
                pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()
        u2.delete()
        u3.delete()


def test_offline_queue_and_slow_online_merge(browser) -> None:
    u1 = TestUser.create("T4 Treas")
    u2 = TestUser.create("T4 Bea")
    ctx1 = ctx2 = None
    trip_id = ""
    cdp = None
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Conflict {_tag()}"
        trip_id = __import__("harness").create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        ctx2, p2, _ = join_via_code(browser, u2, code, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)
        go_tab(p1, "Expense")

        # U2 goes offline and logs an expense locally.
        ctx2.set_offline(True)
        p2.wait_for_timeout(300)
        add_expense_via_ui(p2, "Offline Boat", "400")
        wait_local_trip(p2, trip_id, lambda tr: any(e["title"] == "Offline Boat" for e in tr["expenses"]), timeout=5)
        assert trip_id in app_state(p2).get("dirtyIds", []), "Offline edit not queued as dirty"
        p2.wait_for_timeout(1000)
        db = get_trip_payload(trip_id)
        assert not any(e["title"] == "Offline Boat" for e in db["expenses"]), "Offline expense reached DB while offline"
        # Offline status pill becomes visible.
        p2.get_by_role("status").first.wait_for(state="visible", timeout=5000)

        # While U2 is offline, U1 logs an expense online.
        add_expense_via_ui(p1, "Online Snack", "300")
        wait_trip_in_db(trip_id, lambda p: any(e["title"] == "Online Snack" for e in p["expenses"]), timeout=12)

        # U2 reconnects -> queued expense merges with U1's expense, nothing lost.
        ctx2.set_offline(False)
        payload = wait_trip_in_db(
            trip_id,
            lambda p: {"Offline Boat", "Online Snack"}.issubset({e["title"] for e in p["expenses"]}),
            timeout=20,
        )
        assert len(payload["expenses"]) == 2, f"Expected 2 expenses after merge, got {[e['title'] for e in payload['expenses']]}"
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: {"Offline Boat", "Online Snack"}.issubset({e["title"] for e in tr["expenses"]}),
            timeout=10,
        )
        p1.get_by_text("Offline Boat", exact=True).first.wait_for(state="visible", timeout=10000)
        wait_for(lambda: trip_id not in app_state(p2).get("dirtyIds", []), timeout=10, desc="dirty cleared after reconnect")

        # U1 on a slow link logs an expense while U2 is online and logs another.
        cdp = ctx1.new_cdp_session(p1)
        cdp.send("Network.enable")
        cdp.send(
            "Network.emulateNetworkConditions",
            {
                "offline": False,
                "latency": 1800,
                "downloadThroughput": 200_000,
                "uploadThroughput": 200_000,
                "connectionType": "cellular3g",
            },
        )
        add_expense_via_ui(p1, "Slow Toll", "120")
        add_expense_via_ui(p2, "Fast Coffee", "80")
        payload = wait_trip_in_db(
            trip_id,
            lambda p: {"Slow Toll", "Fast Coffee"}.issubset({e["title"] for e in p["expenses"]}),
            timeout=30,
        )
        titles = sorted(e["title"] for e in payload["expenses"])
        assert titles == ["Fast Coffee", "Offline Boat", "Online Snack", "Slow Toll"], f"Lost/extra expenses under slow link: {titles}"
        # Every device converges to 4 expenses.
        wait_local_trip(p1, trip_id, lambda tr: len(tr["expenses"]) == 4, timeout=15)
        wait_local_trip(p2, trip_id, lambda tr: len(tr["expenses"]) == 4, timeout=15)
        assert not page_errors(p1), f"U1 console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"U2 console/page errors: {page_errors(p2)}"
    finally:
        try:
            if cdp:
                cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
        except Exception:
            pass
        for ctx in (ctx1, ctx2):
            try:
                if ctx:
                    ctx.close()
            except Exception:
                pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()
        u2.delete()


TESTS = [
    ("member_add_remove_access", test_member_add_remove_access),
    ("realtime_sync_latency", test_realtime_sync_latency),
    ("join_code_expenses_and_lock", test_join_code_expenses_and_lock),
    ("offline_queue_and_slow_online_merge", test_offline_queue_and_slow_online_merge),
]


def main() -> int:
    selected = sys.argv[1:]
    tests = [t for t in TESTS if not selected or t[0] in selected]
    cleanup_stale_e2e()
    failures = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        try:
            for name, fn in tests:
                started = time.time()
                try:
                    fn(browser)
                    print(f"PASS  {name} ({time.time() - started:.1f}s)")
                except Exception as exc:  # noqa: BLE001
                    failures += 1
                    import traceback

                    print(f"FAIL  {name} ({time.time() - started:.1f}s): {type(exc).__name__}: {exc}")
                    traceback.print_exc()
        finally:
            browser.close()
    cleanup_stale_e2e()
    print(f"\n{len(tests) - failures}/{len(tests)} passed")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
