"""Edge-case E2E scenarios: onboarding join, open-mode self-add, settlement flow,
and custom split / treat validation."""
from __future__ import annotations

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
    TestUser,
    active_drawer,
    add_expense_via_ui,
    add_member_via_ui,
    app_state,
    cleanup_stale_e2e,
    create_trip_via_ui,
    delete_trip,
    get_trip,
    get_trip_payload,
    go_tab,
    goto_app,
    join_via_code,
    new_page,
    page_errors,
    screenshot,
    trip_in_state,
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


def test_onboarding_join_and_open_self_add(browser) -> None:
    u1 = TestUser.create("Edge Treas")
    u2 = TestUser.create("Edge FirstTimer")
    ctx1 = ctx2 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Onboard {_tag()}"
        trip_id = create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        go_tab(p1, "Expense")
        add_expense_via_ui(p1, "Boat", "500")
        wait_trip_in_db(trip_id, lambda p: any(e["title"] == "Boat" for e in p["expenses"]))

        # Fresh user lands on first-launch onboarding with bottom nav hidden.
        ctx2, p2 = new_page(browser, u2)
        goto_app(p2, "/")
        wait_for(lambda: "/onboarding" in p2.url, timeout=15, desc="first-launch onboarding redirect")
        assert p2.get_by_role("button", name="Expense", exact=True).count() == 0, "bottom nav visible on onboarding"
        assert p2.get_by_role("button", name="Settle", exact=True).count() == 0, "bottom nav visible on onboarding"

        # Join a trip entirely from onboarding via a lowercase invite code.
        p2.get_by_role("button", name="Join via Barkada Code").click()
        p2.locator("#ob-code").wait_for(state="visible", timeout=8000)
        p2.locator("#ob-code").fill(code.lower())
        p2.get_by_role("button", name="Join this trip").click()
        p2.get_by_text(name, exact=True).wait_for(state="visible", timeout=15000)
        p2.get_by_role("button", name=re.compile("Add Myself")).click()
        p2.locator("#join-name").fill("Dax")
        p2.locator("#join-gcash").fill("09170003333")
        p2.get_by_role("button", name=re.compile("Pasok sa Lakad|Join the trip as")).click()
        p2.wait_for_url(re.compile(r".*/lakad/[^/?#]+"), timeout=20000)
        wait_trip_in_db(
            trip_id,
            lambda p: (_member(p, "Dax") or {}).get("claimedByUid") == u2.uid,
            timeout=15,
        )
        assert app_state(p2).get("onboarded") is True, "onboarding did not complete after join"
        p2.get_by_text("Boat", exact=True).first.wait_for(state="visible", timeout=5000)

        # Open mode auto-approves the self-added member's new expense.
        go_tab(p2, "Expense")
        add_expense_via_ui(p2, "Self Snack", "120")
        payload = wait_trip_in_db(
            trip_id,
            lambda p: any(e["title"] == "Self Snack" and e["status"] == "approved" for e in p["expenses"]),
            timeout=12,
        )
        assert len(payload["expenses"]) == 2, f"unexpected expenses: {[e['title'] for e in payload['expenses']]}"
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: any(e["title"] == "Self Snack" and e["status"] == "approved" for e in tr["expenses"]),
            timeout=5,
        )

        # Treasurer sees the new member and auto-approved expense over realtime.
        go_tab(p1, "Friends")
        p1.get_by_text("Dax", exact=True).first.wait_for(state="visible", timeout=7000)
        go_tab(p1, "Expense")
        p1.get_by_text("Self Snack", exact=True).first.wait_for(state="visible", timeout=7000)

        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"first-timer console/page errors: {page_errors(p2)}"
    except Exception:
        for pg, tag in ((p1 if ctx1 else None, "edge_onboard_p1"), (p2 if ctx2 else None, "edge_onboard_p2")):
            try:
                if pg:
                    screenshot(pg, tag)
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


def test_settlement_mark_paid_confirm_and_undo(browser) -> None:
    u1 = TestUser.create("Edge SettleTreas")
    u2 = TestUser.create("Edge SettleBea")
    ctx1 = ctx2 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Settle {_tag()}"
        trip_id = create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        ctx2, p2, _ = join_via_code(browser, u2, code, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)
        go_tab(p1, "Expense")
        add_expense_via_ui(p1, "Boat", "500")
        wait_trip_in_db(trip_id, lambda p: any(e["title"] == "Boat" for e in p["expenses"]))

        # Debtor marks the transfer as sent; only confirmed payments settle balances.
        go_tab(p2, "Settle")
        p2.get_by_role("button", name="I've paid", exact=True).wait_for(state="visible", timeout=10000)
        p2.get_by_role("button", name="I've paid", exact=True).click()
        db_sent = wait_trip_in_db(
            trip_id,
            lambda p: len(p.get("payments", [])) == 1 and p["payments"][0]["status"] == "sent",
            timeout=12,
        )
        payment = db_sent["payments"][0]
        assert payment["amount"] == 25000, f"expected 25000 centavos owed, got {payment}"
        p2.get_by_text(re.compile(r"Sent\. Waiting on .* to confirm")).wait_for(state="visible", timeout=7000)
        assert p2.get_by_role("button", name="I've paid", exact=True).count() == 0, "I've paid still shown while pending confirm"

        # Treasurer confirms; payment moves to confirmed and the settle card clears.
        go_tab(p1, "Settle")
        confirm = p1.get_by_role("button", name="Click to confirm payment", exact=True)
        confirm.wait_for(state="visible", timeout=10000)
        confirm.click()
        wait_trip_in_db(
            trip_id,
            lambda p: len(p.get("payments", [])) == 1 and p["payments"][0]["status"] == "confirmed",
            timeout=12,
        )
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: len(tr.get("payments", [])) == 1 and tr["payments"][0]["status"] == "confirmed",
            timeout=10,
        )
        p2.get_by_text(re.compile(r"Sent\. Waiting on")).wait_for(state="detached", timeout=7000)
        assert p2.get_by_role("button", name="I've paid", exact=True).count() == 0, "settle card still actionable after confirm"
        p1.wait_for_timeout(500)
        assert p1.get_by_role("button", name="Click to confirm payment", exact=True).count() == 0, "confirm CTA still visible after confirm"

        # New expense re-opens a balance; debtor can undo a sent payment before confirmation.
        go_tab(p1, "Expense")
        add_expense_via_ui(p1, "Dinner", "300")
        wait_trip_in_db(
            trip_id,
            lambda p: any(e["title"] == "Dinner" for e in p["expenses"])
            and len(p.get("payments", [])) == 1,
        )
        go_tab(p2, "Settle")
        p2.get_by_role("button", name="I've paid", exact=True).wait_for(state="visible", timeout=10000)
        p2.get_by_role("button", name="I've paid", exact=True).click()
        wait_trip_in_db(
            trip_id,
            lambda p: len([x for x in p.get("payments", []) if x["status"] == "sent"]) == 1,
            timeout=12,
        )
        cancel = p2.get_by_role("button", name="Cancel", exact=True)
        cancel.wait_for(state="visible", timeout=7000)
        cancel.click()
        wait_trip_in_db(
            trip_id,
            lambda p: len([x for x in p.get("payments", []) if x["status"] == "sent"]) == 0,
            timeout=12,
        )
        p2.get_by_role("button", name="I've paid", exact=True).wait_for(state="visible", timeout=8000)

        # Mark sent again and confirm the second payment.
        p2.get_by_role("button", name="I've paid", exact=True).click()
        wait_trip_in_db(
            trip_id,
            lambda p: len([x for x in p.get("payments", []) if x["status"] == "sent"]) == 1,
            timeout=12,
        )
        go_tab(p1, "Settle")
        p1.get_by_role("button", name="Click to confirm payment", exact=True).wait_for(state="visible", timeout=10000)
        p1.get_by_role("button", name="Click to confirm payment", exact=True).click()
        final = wait_trip_in_db(
            trip_id,
            lambda p: len([x for x in p.get("payments", []) if x["status"] == "confirmed"]) == 2,
            timeout=12,
        )
        assert len([x for x in final["payments"] if x["status"] == "sent"]) == 0
        wait_local_trip(
            p2,
            trip_id,
            lambda tr: len([x for x in tr.get("payments", []) if x["status"] == "confirmed"]) == 2,
            timeout=10,
        )
        p2.wait_for_timeout(400)
        assert p2.get_by_role("button", name="I've paid", exact=True).count() == 0, "still owes after final confirm"

        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"debtor console/page errors: {page_errors(p2)}"
    except Exception:
        for pg, tag in ((p1 if ctx1 else None, "edge_settle_p1"), (p2 if ctx2 else None, "edge_settle_p2")):
            try:
                if pg:
                    screenshot(pg, tag)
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


def test_custom_split_treat_and_validation(browser) -> None:
    u1 = TestUser.create("Edge SplitTreas")
    ctx1 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Custom {_tag()}"
        trip_id = create_trip_via_ui(p1, u1, name)
        add_member_via_ui(p1, "Bea")
        add_member_via_ui(p1, "Cee")
        payload = wait_trip_in_db(
            trip_id,
            lambda p: len([m for m in p["members"] if not m.get("leftAt")]) == 3,
        )
        treas = _member(payload, "Edge SplitTreas")
        bea = _member(payload, "Bea")
        cee = _member(payload, "Cee")
        assert treas and bea and cee
        go_tab(p1, "Expense")

        # Custom amounts that don't sum to the bill must be rejected client-side.
        p1.get_by_role("button", name="Add expense").click()
        p1.locator("#f-amt").wait_for(state="visible", timeout=10000)
        p1.locator("#f-amt").fill("100")
        p1.locator("#f-title").fill("Custom Snack")
        drawer = active_drawer(p1)
        drawer.wait_for(state="visible", timeout=8000)
        drawer.get_by_role("button", name=re.compile("^How to split")).click()
        drawer.get_by_role("button", name="Exacts", exact=True).click()
        drawer.locator('[aria-label="Exacts"]').first.click()
        p1.get_by_role("option", name="Amounts", exact=True).click()
        drawer.locator(f'input[aria-label="{treas["name"]}"]').fill("60")
        drawer.locator(f'input[aria-label="{bea["name"]}"]').fill("40")
        drawer.locator(f'input[aria-label="{cee["name"]}"]').fill("20")
        drawer.get_by_role("button", name=re.compile("Save & approve expense")).click()
        p1.get_by_text("Custom amounts must add up to the bill.").wait_for(state="visible", timeout=5000)
        assert not any(e["title"] == "Custom Snack" for e in get_trip_payload(trip_id)["expenses"]), "invalid split was saved"

        # Fix the remaining amount; saved expense persists exact centavo allocations.
        drawer.locator(f'input[aria-label="{cee["name"]}"]').fill("0")
        drawer.get_by_role("button", name=re.compile("Save & approve expense")).click()
        saved = wait_trip_in_db(
            trip_id,
            lambda p: any(e["title"] == "Custom Snack" for e in p["expenses"]),
            timeout=12,
        )
        snack = next(e for e in saved["expenses"] if e["title"] == "Custom Snack")
        assert snack["method"] == "custom", f"method={snack.get('method')}"
        assert snack["custom"].get(treas["id"]) == 6000, f"treasurer custom share: {snack['custom']}"
        assert snack["custom"].get(bea["id"]) == 4000, f"Bea custom share: {snack['custom']}"
        assert snack["custom"].get(cee["id"], 0) == 0, f"Cee custom share: {snack['custom']}"

        # Treat flow: cover Bea's full share of a 300 bill from the other two.
        p1.get_by_role("button", name="Add expense").click()
        p1.locator("#f-amt").wait_for(state="visible", timeout=10000)
        p1.locator("#f-amt").fill("300")
        p1.locator("#f-title").fill("Treat Dinner")
        drawer = active_drawer(p1)
        drawer.wait_for(state="visible", timeout=8000)
        drawer.get_by_role("button", name=re.compile("^More options")).click()
        drawer.get_by_role("button", name=bea["name"], exact=True).click()
        drawer.get_by_role("button", name=re.compile("Save & approve expense")).click()
        # Either the treat saves directly, or a validation message explains why.
        try:
            saved_treat = wait_trip_in_db(
                trip_id,
                lambda p: any(e["title"] == "Treat Dinner" for e in p["expenses"]),
                timeout=8,
            )
        except AssertionError:
            body = drawer.inner_text() if drawer.count() else p1.inner_text("body")
            raise AssertionError(f"Treat expense did not save; drawer text: {body[:500]}")
        dinner = next(e for e in saved_treat["expenses"] if e["title"] == "Treat Dinner")
        treats = dinner.get("treats") or []
        assert any(t.get("id") == bea["id"] for t in treats), f"Bea missing from treats: {treats}"
        assert len(treats) == 1 and not treats[0].get("sponsors"), f"unexpected default sponsors: {treats}"
        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
    except Exception:
        if ctx1:
            try:
                screenshot(ctx1.pages[0], "edge_custom_fail")
            except Exception:
                pass
        raise
    finally:
        if ctx1:
            try:
                ctx1.close()
            except Exception:
                pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()


def test_seat_recovery_with_gcash_last4(browser) -> None:
    u1 = TestUser.create("Edge LockTreas")
    u2 = TestUser.create("Edge LockBea")
    u3 = TestUser.create("Edge LockRecover")
    ctx1 = ctx2 = ctx3 = None
    trip_id = ""
    try:
        ctx1, p1 = new_page(browser, u1)
        name = f"{E2E_PREFIX}Recover {_tag()}"
        trip_id = create_trip_via_ui(p1, u1, name)
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        ctx2, p2, _ = join_via_code(browser, u2, code, "Bea", gcash="09170001111")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)

        # Another device can't take the seat with a wrong code, but can with GCash last4.
        ctx3, p3 = new_page(browser, u3)
        goto_app(p3, f"/join/{code}")
        p3.get_by_text("Who are you in this group?").wait_for(state="visible", timeout=15000)
        p3.get_by_role("button", name=re.compile("^Bea")).first.click()
        p3.locator("#join-pin").wait_for(state="visible", timeout=8000)
        p3.locator("#join-pin").fill("0000")
        join_btn = p3.get_by_role("button", name=re.compile("Join the trip as|Join the trip as Bea"))
        join_btn.click()
        p3.get_by_text("Wrong PIN. Try again, or ask the treasurer to Reset Lock.").wait_for(
            state="visible", timeout=6000
        )
        assert _member(get_trip_payload(trip_id), "Bea")["claimedByUid"] == u2.uid, "wrong code took the seat"

        p3.locator("#join-pin").fill("1111")
        p3.get_by_role("button", name=re.compile("Join the trip as")).click()
        p3.wait_for_url(re.compile(r".*/lakad/[^/?#]+"), timeout=15000)
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u3.uid, timeout=12)

        # Original holder loses access when the seat is reclaimed via recovery.
        wait_for(lambda: trip_in_state(p2, trip_id) is None, timeout=15, desc="displaced holder loses trip")
        assert trip_id in app_state(p2).get("hiddenTripIds", []), "recovered trip not hidden for old holder"
        assert not page_errors(p1), f"treasurer console/page errors: {page_errors(p1)}"
        assert not page_errors(p3), f"recovery console/page errors: {page_errors(p3)}"
    except Exception:
        for pg, tag in (
            (p1 if ctx1 else None, "edge_recover_p1"),
            (p2 if ctx2 else None, "edge_recover_p2"),
            (p3 if ctx3 else None, "edge_recover_p3"),
        ):
            try:
                if pg:
                    screenshot(pg, tag)
            except Exception:
                pass
        raise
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


TESTS = [
    ("onboarding_join_and_open_self_add", test_onboarding_join_and_open_self_add),
    ("settlement_mark_paid_confirm_and_undo", test_settlement_mark_paid_confirm_and_undo),
    ("custom_split_treat_and_validation", test_custom_split_treat_and_validation),
    ("seat_recovery_with_gcash_last4", test_seat_recovery_with_gcash_last4),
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
    print(f"\n{len(tests) - failures}/{len(tests)} passed (target {APP_URL})")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
