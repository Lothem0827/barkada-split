"""Shared Playwright + Supabase harness for Tally E2E tests.

Local target only (APP_URL default http://localhost:3000). Uses the service
role key from .env.local to create/delete auth users and clean up E2E trips.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = ROOT / ".env.local"
ARTIFACT_DIR = ROOT / ".cursor" / "e2e-artifacts"
APP_URL = os.environ.get("E2E_APP_URL", "http://localhost:3000").rstrip("/")
E2E_PREFIX = "E2E "


def load_env() -> dict[str, str]:
    env: dict[str, str] = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip().strip('"')
    return env


ENV = load_env()
SUPABASE_URL = (ENV.get("NEXT_PUBLIC_SUPABASE_URL") or "").rstrip("/")
SERVICE_KEY = ENV.get("SUPABASE_SERVICE_ROLE_KEY") or ""
PUBLISHABLE_KEY = ENV.get("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") or ENV.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") or ""
PROJECT_REF = SUPABASE_URL.split("//")[-1].split(".")[0] if SUPABASE_URL else ""
AUTH_STORAGE_KEY = f"sb-{PROJECT_REF}-auth-token"
STORE_KEY = "barkada-split-v7"


class ApiError(RuntimeError):
    pass


def api_request(
    path: str,
    *,
    method: str = "GET",
    data: Any = None,
    key: str | None = None,
    headers: dict[str, str] | None = None,
    raw: bool = False,
) -> Any:
    use_key = key if key is not None else SERVICE_KEY
    request_headers = {"apikey": use_key, "Content-Type": "application/json"}
    if use_key.startswith("sb_secret") or use_key.count(".") == 2:
        request_headers["Authorization"] = f"Bearer {use_key}"
    if headers:
        request_headers.update(headers)
    body = None
    if data is not None:
        body = data if isinstance(data, (bytes, bytearray)) else json.dumps(data).encode("utf-8")
    request = urllib.request.Request(SUPABASE_URL + path, data=body, headers=request_headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = response.read()
            if raw:
                return response.status, payload
            return json.loads(payload) if payload else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")
        raise ApiError(f"{method} {path} -> {exc.code}: {detail}") from exc


def rest(path: str, *, method: str = "GET", data: Any = None, headers: dict[str, str] | None = None) -> Any:
    return api_request("/rest/v1" + path, method=method, data=data, headers=headers)


def user_rest(user: "TestUser", path: str, *, method: str = "GET", data: Any = None) -> Any:
    """Call PostgREST as a signed-in user (RLS enforced)."""
    return api_request(
        "/rest/v1" + path,
        method=method,
        data=data,
        key=PUBLISHABLE_KEY,
        headers={"Authorization": f"Bearer {user.session['access_token']}"},
    )


def admin_create_user(email: str, password: str) -> dict[str, Any]:
    return api_request(
        "/auth/v1/admin/users",
        method="POST",
        data={"email": email, "password": password, "email_confirm": True},
    )


def admin_delete_user(uid: str) -> None:
    try:
        api_request(f"/auth/v1/admin/users/{uid}", method="DELETE")
    except ApiError:
        pass


def admin_list_users() -> list[dict[str, Any]]:
    result = api_request("/auth/v1/admin/users?page=1&per_page=1000")
    return result.get("users", []) if isinstance(result, dict) else []


def password_token(email: str, password: str) -> dict[str, Any]:
    token = api_request(
        "/auth/v1/token?grant_type=password",
        method="POST",
        data={"email": email, "password": password},
        key=PUBLISHABLE_KEY,
    )
    session = dict(token)
    session["expires_at"] = int(time.time()) + int(session.get("expires_in", 3600))
    return session


@dataclass
class TestUser:
    display_name: str
    email: str
    password: str
    uid: str = ""
    session: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def create(cls, display_name: str) -> "TestUser":
        tag = uuid.uuid4().hex[:10]
        email = f"e2e-{tag}@example.com"
        password = "TestPass123!"
        created = admin_create_user(email, password)
        user = cls(display_name=display_name, email=email, password=password, uid=created["id"])
        user.session = password_token(email, password)
        return user

    def delete(self) -> None:
        if self.uid:
            admin_delete_user(self.uid)
            self.uid = ""


def auth_init_script(session: dict[str, Any]) -> str:
    return "localStorage.setItem(%s, %s)" % (
        json.dumps(AUTH_STORAGE_KEY),
        json.dumps(json.dumps(session)),
    )


STANDALONE_EMULATION = """
(() => {
  const orig = window.matchMedia.bind(window)
  const fake = (query) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return false },
  })
  window.matchMedia = (query) => {
    if (String(query).replace(/\\s+/g, '') === '(display-mode:standalone)') return fake(query)
    return orig(query)
  }
})()
"""


def new_context(browser, user: TestUser, **options):
    emu_standalone = bool(options.pop("emu_standalone", False))
    ctx_options: dict[str, Any] = {"viewport": {"width": 390, "height": 844}}
    ctx_options.update(options)
    context = browser.new_context(**ctx_options)
    context.add_init_script(script=auth_init_script(user.session))
    if emu_standalone:
        context.add_init_script(script=STANDALONE_EMULATION)
    return context


def new_page(browser, user: TestUser, **options):
    context = new_context(browser, user, **options)
    page = context.new_page()
    attach_error_collector(page)
    return context, page


def attach_error_collector(page) -> list[str]:
    errors: list[str] = []
    page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))
    page.on(
        "console",
        lambda msg: errors.append(f"console.error: {msg.text}")
        if msg.type == "error" and "Download the React DevTools" not in msg.text
        else None,
    )
    page._e2e_errors = errors  # type: ignore[attr-defined]
    return errors


def page_errors(page) -> list[str]:
    errors = list(getattr(page, "_e2e_errors", []))
    # Offline tests intentionally cut the network; Chromium logs failed fetches.
    ignore = ("ERR_INTERNET_DISCONNECTED", "ERR_NETWORK_CHANGED")
    return [e for e in errors if not any(token in e for token in ignore)]


def app_state(page) -> dict[str, Any]:
    raw = page.evaluate("() => localStorage.getItem(%s)" % json.dumps(STORE_KEY))
    if not raw:
        return {}
    parsed = json.loads(raw)
    return parsed.get("state", {}).get("state", {})


def trip_in_state(page, trip_id: str) -> dict[str, Any] | None:
    state = app_state(page)
    for trip in state.get("lakads", []):
        if trip.get("id") == trip_id:
            return trip
    return None


def wait_for(
    fn: Callable[[], Any],
    *,
    timeout: float = 20.0,
    interval: float = 0.25,
    desc: str = "condition",
) -> Any:
    deadline = time.time() + timeout
    last_error: Exception | None = None
    while time.time() < deadline:
        try:
            value = fn()
            if value:
                return value
        except Exception as exc:  # noqa: BLE001 - polling helper
            last_error = exc
        time.sleep(interval)
    suffix = f" ({last_error})" if last_error else ""
    raise AssertionError(f"Timed out after {timeout}s waiting for {desc}{suffix}")


def wait_visible(locator, timeout: float = 15000) -> None:
    locator.wait_for(state="visible", timeout=timeout)


def wait_hidden(locator, timeout: float = 15000) -> None:
    locator.wait_for(state="hidden", timeout=timeout)


# ── DB helpers ───────────────────────────────────────────────────────────────


def get_trip(trip_id: str) -> dict[str, Any] | None:
    rows = rest(f"/lakads?id=eq.{urllib.parse.quote(trip_id)}&select=id,join_code,payload,updated_at,created_by")
    return rows[0] if rows else None


def get_trip_payload(trip_id: str) -> dict[str, Any] | None:
    row = get_trip(trip_id)
    return row.get("payload") if row else None


def patch_trip_payload(trip_id: str, payload: dict[str, Any]) -> None:
    # updated_at is bumped by the DB trigger; let it own the CAS timestamp.
    rest(f"/lakads?id=eq.{urllib.parse.quote(trip_id)}", method="PATCH", data={"payload": payload})


def delete_trip(trip_id: str) -> None:
    try:
        rest(f"/lakads?id=eq.{urllib.parse.quote(trip_id)}", method="DELETE")
    except ApiError:
        pass


def iso_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime()) + ".%03dZ" % (int(time.time() * 1000) % 1000)


def wait_trip_in_db(trip_id: str, predicate: Callable[[dict[str, Any]], bool] | None = None, timeout: float = 20.0) -> dict[str, Any]:
    def check():
        payload = get_trip_payload(trip_id)
        if not payload:
            return None
        if predicate and not predicate(payload):
            return None
        return payload

    return wait_for(check, timeout=timeout, desc=f"trip {trip_id} in DB")


def wait_db_member(trip_id: str, name: str, predicate: Callable[[dict[str, Any]], bool] | None = None, timeout: float = 20.0) -> dict[str, Any]:
    target = name.strip().lower()

    def ok(payload: dict[str, Any]) -> bool:
        members = [m for m in payload.get("members", []) if str(m.get("name", "")).strip().lower() == target]
        if not members:
            return False
        return predicate(members[0], payload) if predicate else True

    return wait_trip_in_db(trip_id, ok, timeout=timeout)


def wait_local_trip(page, trip_id: str, predicate: Callable[[dict[str, Any]], bool], timeout: float = 20.0) -> dict[str, Any]:
    def check():
        trip = trip_in_state(page, trip_id)
        if trip and predicate(trip):
            return trip
        return None

    return wait_for(check, timeout=timeout, desc=f"local trip state for {trip_id}")


# ── UI helpers ───────────────────────────────────────────────────────────────


def screenshot(page, name: str) -> str:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    path = ARTIFACT_DIR / f"{name}.png"
    try:
        page.screenshot(path=str(path), full_page=True)
    except Exception:
        pass
    return str(path)


def goto_app(page, path: str = "/") -> None:
    page.goto(APP_URL + path, wait_until="networkidle", timeout=60000)


def create_trip_via_ui(page, user: TestUser, name: str) -> str:
    goto_app(page, "/")
    page.get_by_role("button", name="Create a New Lakad").click(timeout=15000)
    page.wait_for_timeout(400)
    first_input = page.locator("input").first
    first_input.wait_for(state="visible", timeout=10000)
    first_input.fill(user.display_name)
    page.get_by_role("button", name="Continue").click()
    page.wait_for_url("**/create**", timeout=15000)
    page.locator("#create-trip-name").fill(name)
    page.get_by_role("button", name="Create trip").click()
    page.get_by_text("Hooray! You've created a trip").wait_for(state="visible", timeout=15000)
    page.get_by_role("button", name="Skip", exact=True).click()
    page.wait_for_url("**/lakad/**", timeout=15000)
    trip_id = re.search(r"/lakad/([^/?#]+)", page.url).group(1)
    # "just created" invite sheet opens on entering the trip.
    skip_log = page.get_by_role("button", name=re.compile("Skip for now"))
    try:
        skip_log.wait_for(state="visible", timeout=4000)
        skip_log.click()
        page.locator('[role="dialog"][data-slot="drawer-popup"][data-open]').wait_for(
            state="detached", timeout=4000
        )
        page.wait_for_timeout(250)
    except Exception:
        pass
    wait_trip_in_db(trip_id, timeout=20)
    return trip_id


def open_trip_ui(page, trip_id: str) -> None:
    if f"/lakad/{trip_id}" not in page.url:
        goto_app(page, f"/lakad/{trip_id}")
    wait_for(lambda: page.get_by_role("button", name="Friends", exact=True).count() > 0, desc="trip nav visible", timeout=15000)


def go_tab(page, label: str) -> None:
    # Bottom nav labels are "Expense", "Settle", "Friends".
    page.get_by_role("button", name=label, exact=True).click(timeout=10000)
    page.wait_for_timeout(300)


def active_drawer(page):
    """The visible base-ui drawer (toasts also use role=dialog, so exclude them)."""
    return page.locator('[role="dialog"][data-slot="drawer-popup"][data-open]').last


def add_member_via_ui(page, name: str, gcash: str = "") -> None:
    go_tab(page, "Friends")
    page.get_by_role("button", name="Add friends", exact=True).click(timeout=10000)
    field = page.locator("#f-mn")
    field.wait_for(state="visible", timeout=10000)
    field.fill(name)
    if gcash:
        page.locator("#f-mg").fill(gcash)
    drawer = active_drawer(page)
    drawer.wait_for(state="visible", timeout=8000)
    drawer.get_by_role("button", name="Add friends", exact=True).click()
    page.wait_for_timeout(400)


def remove_member_via_ui(page, name: str, *, wait_done: bool = True) -> None:
    go_tab(page, "Friends")
    page.get_by_role("button", name=name, exact=True).click(timeout=10000)
    dialog = active_drawer(page)
    dialog.wait_for(state="visible", timeout=8000)
    dialog.get_by_role("button", name="Remove", exact=True).click()
    if wait_done:
        page.wait_for_timeout(5600)


def add_expense_via_ui(page, title: str, amount: str) -> None:
    page.get_by_role("button", name="Add expense").click(timeout=10000)
    page.locator("#f-amt").wait_for(state="visible", timeout=10000)
    page.locator("#f-amt").fill(amount)
    page.locator("#f-title").fill(title)
    page.get_by_role("button", name=re.compile("Save & approve expense|Submit expense for approval|Propose edit")).click()
    page.wait_for_timeout(500)


def join_via_code(browser, user: TestUser, code: str, seat_name: str, gcash: str = "09170001111", add_self: bool = False, **ctx_options):
    context, page = new_page(browser, user, **ctx_options)
    goto_app(page, f"/join/{code}")
    page.get_by_text("Who are you in this group?").wait_for(state="visible", timeout=20000)
    if add_self:
        page.get_by_role("button", name=re.compile("Add Myself")).click()
        page.locator("#join-name").wait_for(state="visible", timeout=8000)
        page.locator("#join-name").fill(seat_name)
    else:
        page.get_by_role("button", name=re.compile("^" + re.escape(seat_name))).first.click()
    page.locator("#join-gcash").wait_for(state="visible", timeout=8000)
    page.locator("#join-gcash").fill(gcash)
    button = page.get_by_role("button", name=re.compile("Join the trip as|Pasok sa Lakad"))
    button.click()
    page.wait_for_url(re.compile(r".*/lakad/[^/?#]+"), timeout=20000)
    page.wait_for_timeout(500)
    trip_id = re.search(r"/lakad/([^/?#]+)", page.url).group(1)
    return context, page, trip_id


def close_drawers(page) -> None:
    for _ in range(3):
        if page.keyboard is None:
            return
        page.keyboard.press("Escape")
        page.wait_for_timeout(120)


# ── Test registry / runner ───────────────────────────────────────────────────


@dataclass
class TestCase:
    name: str
    fn: Callable[[Any], None]


class Recorder:
    def __init__(self) -> None:
        self.results: list[tuple[str, str, str]] = []

    def ok(self, name: str) -> None:
        self.results.append((name, "PASS", ""))
        print(f"PASS  {name}")

    def fail(self, name: str, detail: str) -> None:
        self.results.append((name, "FAIL", detail))
        print(f"FAIL  {name}: {detail}")


def run_case(name: str, fn: Callable[[], None]) -> bool:
    started = time.time()
    try:
        fn()
        print(f"PASS  {name} ({time.time() - started:.1f}s)")
        return True
    except Exception as exc:  # noqa: BLE001
        detail = f"{type(exc).__name__}: {exc}"
        print(f"FAIL  {name} ({time.time() - started:.1f}s): {detail}")
        traceback = __import__("traceback").format_exc()
        print(traceback)
        return False


def cleanup_stale_e2e() -> None:
    """Delete trips named E2E ... and e2e-* auth users from previous runs."""
    try:
        rows = rest("/lakads?select=id,payload&payload->>name=like.E2E%25")
    except ApiError:
        rows = []
    for row in rows or []:
        name = (row.get("payload") or {}).get("name", "")
        if name.startswith(E2E_PREFIX):
            delete_trip(row["id"])
    # Also catch stragglers whose payload filter missed due to URL encoding.
    try:
        rows = rest("/lakads?select=id,payload")
        for row in rows or []:
            name = (row.get("payload") or {}).get("name", "")
            if name.startswith(E2E_PREFIX):
                delete_trip(row["id"])
    except ApiError:
        pass
    for user in admin_list_users():
        email = str(user.get("email") or "")
        if email.startswith("e2e-") and email.endswith("@example.com"):
            admin_delete_user(user["id"])
