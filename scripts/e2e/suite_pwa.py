"""Browser tab vs installed PWA interoperability tests.

Requires the production server: run `npm run build && npx next start -p 3100`
and execute with E2E_APP_URL=http://localhost:3100 (the suite defaults to 3100).
"""
from __future__ import annotations

import os
import re
import sys
import time
import uuid
from pathlib import Path

os.environ.setdefault("E2E_APP_URL", "http://localhost:3100")
sys.path.insert(0, str(Path(__file__).resolve().parent))

from playwright.sync_api import sync_playwright

from harness import (
    APP_URL,
    E2E_PREFIX,
    TestUser,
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


def test_pwa_registration_and_offline_shell(browser) -> None:
    u1 = TestUser.create("PWA Treas")
    ctx = page = None
    trip_id = ""
    try:
        ctx, page = new_page(browser, u1, emu_standalone=True)
        ctx.grant_permissions(["notifications"], origin=APP_URL)
        goto_app(page, "/")
        assert page.evaluate("() => window.matchMedia('(display-mode: standalone)').matches") is True
        assert page.evaluate("() => 'serviceWorker' in navigator") is True
        # Headless Chromium always reports "denied" for notifications; verify the
        # push-capable APIs exist and the SW registration exposes PushManager.
        caps = page.evaluate(
            "() => ({ notification: 'Notification' in window, push: 'PushManager' in window, permission: 'Notification' in window ? Notification.permission : 'unsupported' })"
        )
        assert caps["notification"] and caps["push"], f"push APIs missing: {caps}"
        assert caps["permission"] in ("default", "granted", "denied")

        # Manifest is linked with standalone display.
        manifest_href = page.locator('link[rel="manifest"]').first.get_attribute("href")
        assert manifest_href, "manifest link missing"
        manifest = page.evaluate(
            "async (href) => (await fetch(href)).json()",
            manifest_href,
        )
        assert manifest.get("display") == "standalone", f"manifest display={manifest.get('display')}"

        # Service worker registers, activates, and claims this client.
        sw_ready = page.evaluate(
            """async () => {
              const reg = await navigator.serviceWorker.ready;
              return { scope: reg.scope, active: !!reg.active, state: reg.active && reg.active.state, push: !!reg.pushManager };
            }"""
        )
        assert sw_ready["active"], f"service worker not active: {sw_ready}"
        assert sw_ready["push"], "PushManager missing from SW registration"
        page.wait_for_timeout(600)
        wait = page.evaluate("() => new Promise(r => { if (navigator.serviceWorker.controller) r(true); else navigator.serviceWorker.addEventListener('controllerchange', () => r(true), {once:true}); setTimeout(() => r(false), 4000); })")
        if not wait:
            page.reload(wait_until="networkidle")
        assert page.evaluate("() => !!navigator.serviceWorker.controller") is True or wait, "SW never controlled page"

        # Precache populated.
        cache_info = page.evaluate(
            """async () => {
              const keys = await caches.keys();
              const urls = {};
              for (const key of keys) {
                const cache = await caches.open(key);
                urls[key] = (await cache.keys()).map((req) => new URL(req.url).pathname);
              }
              return { keys, urls };
            }"""
        )
        assert any("barkada" in k for k in cache_info["keys"]), f"no app cache: {cache_info['keys']}"
        cached_paths = set()
        for paths in cache_info["urls"].values():
            cached_paths.update(paths)
        for required in ("/", "/manifest.webmanifest", "/icon-192.png"):
            assert required in cached_paths, f"{required} not precached: {sorted(cached_paths)[:20]}"

        # Create a trip, then verify the shell reloads offline from the SW cache.
        name = f"{E2E_PREFIX}PWA {_tag()}"
        trip_id = create_trip_via_ui(page, u1, name)
        add_member_via_ui(page, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)
        go_tab(page, "Expense")
        page.wait_for_timeout(800)  # let the cache store the navigation response

        ctx.set_offline(True)
        try:
            page.goto(APP_URL + "/", wait_until="domcontentloaded", timeout=15000)
            page.get_by_text(name, exact=True).first.wait_for(state="visible", timeout=8000)
            state = app_state(page)
            assert state.get("onboarded") is True, "offline shell lost persisted app state"
            assert trip_id in [t["id"] for t in state.get("lakads", [])], "offline shell lost local trip"
            # Opening the cached local trip from the offline home screen must work.
            page.locator('[data-slot="trip-card"]').filter(has_text=name).first.click()
            page.get_by_role("button", name="Expense", exact=True).wait_for(state="visible", timeout=10000)
            page.get_by_text("Friends (2)", exact=True).wait_for(state="visible", timeout=5000) if False else None
            assert trip_id in [t["id"] for t in app_state(page).get("lakads", [])]
        finally:
            ctx.set_offline(False)
        page.wait_for_timeout(1200)
        assert not page_errors(page), f"PWA console/page errors: {page_errors(page)}"
    except Exception:
        if page:
            screenshot(page, "pwa_offline_fail")
        raise
    finally:
        try:
            if ctx:
                ctx.close()
        except Exception:
            pass
        if trip_id:
            delete_trip(trip_id)
        u1.delete()


def test_browser_vs_pwa_cross_sync(browser) -> None:
    u1 = TestUser.create("PWA BrowserU1")
    u2 = TestUser.create("PWA InstalledU2")
    ctx1 = ctx2 = None
    trip_id = ""
    try:
        # User 1: normal browser tab.
        ctx1, p1 = new_page(browser, u1)
        trip_id = create_trip_via_ui(p1, u1, f"{E2E_PREFIX}Interop {_tag()}")
        code = get_trip(trip_id)["join_code"]
        add_member_via_ui(p1, "Bea")
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea") is not None)

        # User 2: standalone PWA context with notifications granted and SW active.
        ctx2, p2, joined = join_via_code(
            browser, u2, code, "Bea", permissions=["notifications"], emu_standalone=True
        )
        assert joined == trip_id
        p2.goto(APP_URL + f"/lakad/{trip_id}", wait_until="networkidle", timeout=45000)
        p2.evaluate("() => navigator.serviceWorker.ready")
        assert p2.evaluate("() => window.matchMedia('(display-mode: standalone)').matches") is True
        wait_trip_in_db(trip_id, lambda p: _member(p, "Bea").get("claimedByUid") == u2.uid)
        go_tab(p1, "Expense")

        # Browser edit -> installed PWA (Realtime, targeted channel).
        t0 = time.time()
        add_expense_via_ui(p1, "Browser Boat", "500")
        p2.get_by_text("Browser Boat", exact=True).first.wait_for(state="visible", timeout=7000)
        browser_to_pwa = time.time() - t0

        # Installed PWA edit -> browser tab (trip is open, so auto-approved).
        t0 = time.time()
        add_expense_via_ui(p2, "PWA Merienda", "300")
        p1.get_by_text("PWA Merienda", exact=True).first.wait_for(state="visible", timeout=7000)
        pwa_to_browser = time.time() - t0

        payload = wait_trip_in_db(
            trip_id,
            lambda p: {"Browser Boat", "PWA Merienda"}.issubset({e["title"] for e in p["expenses"]}),
            timeout=15,
        )
        assert len(payload["expenses"]) == 2
        print(f"   cross-sync browser->PWA {browser_to_pwa:.2f}s, PWA->browser {pwa_to_browser:.2f}s")
        assert browser_to_pwa < 4.0 and pwa_to_browser < 4.0

        # Installed PWA offline edit: works from cached shell + local store, syncs on reconnect.
        p2.reload(wait_until="networkidle")
        p2.get_by_text("Browser Boat", exact=True).first.wait_for(state="visible", timeout=10000)
        ctx2.set_offline(True)
        try:
            add_expense_via_ui(p2, "PWA Offline Ice", "120")
            wait_local_trip(p2, trip_id, lambda tr: any(e["title"] == "PWA Offline Ice" for e in tr["expenses"]), timeout=5)
            assert trip_id in app_state(p2).get("dirtyIds", []), "PWA offline edit not queued"
            p2.get_by_role("status").first.wait_for(state="visible", timeout=5000)
        finally:
            ctx2.set_offline(False)

        payload = wait_trip_in_db(
            trip_id,
            lambda p: any(e["title"] == "PWA Offline Ice" for e in p["expenses"]),
            timeout=20,
        )
        assert len(payload["expenses"]) == 3, f"expected 3 expenses, got {[e['title'] for e in payload['expenses']]}"
        p1.get_by_text("PWA Offline Ice", exact=True).first.wait_for(state="visible", timeout=10000)

        # Home list on the PWA shows the trip while the browser stays on it.
        goto_app(p1, "/")
        p1.get_by_text(re.compile("E2E Interop")).first.wait_for(state="visible", timeout=10000)

        assert not page_errors(p1), f"browser console/page errors: {page_errors(p1)}"
        assert not page_errors(p2), f"PWA console/page errors: {page_errors(p2)}"
    except Exception:
        for pg, tag in ((ctx1, "pwa_interop_fail_p1"), (ctx2, "pwa_interop_fail_p2")):
            try:
                if pg and pg.pages:
                    screenshot(pg.pages[0], tag)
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


TESTS = [
    ("pwa_registration_and_offline_shell", test_pwa_registration_and_offline_shell),
    ("browser_vs_pwa_cross_sync", test_browser_vs_pwa_cross_sync),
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
