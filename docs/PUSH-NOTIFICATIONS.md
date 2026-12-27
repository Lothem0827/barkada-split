# Push notifications (Tally PWA)

Tally sends Web Push notifications for:

- **Nudges** — someone nudged you.
- **Payments** — a payment was marked sent (confirm request), confirmed, reverted, or cancelled.
- **Approvals** — new pending expenses, expense approved/returned, edit proposals and their outcomes.
- **Trip activity** — someone joined the trip, or you became treasurer.
- **Milestones** — the trip is fully settled.

Each device can toggle every category in **Profile → Notifications**.

## How it works

1. The browser registers a Web Push subscription and stores it in `public.push_subscriptions` (one row per device/account).
2. A Supabase Database Webhook fires on `public.lakads` `UPDATE` and POSTs `{ record, old_record }` to `/api/push/notify`.
3. `lib/push-notify.ts` diffs the two trip snapshots and builds notification events.
4. The route verifies the webhook secret, resolves recipient members → `claimedByUid`, filters their per-category preferences, and sends via `web-push` (VAPID).
5. `public/sw.js` receives the push and shows the notification; tapping it opens the deep link (`/lakad/[id]?focus=…`, `?tab=…`, or `/lakad/[id]/expense/[expenseId]`).

Only real (synced) trips trigger notifications — demo/seed trips never upload.

## One-time setup

### 1. Apply the migration

Run `supabase/migrations/20261228000000_push_subscriptions.sql` in the Supabase SQL editor (or `supabase db push`). It creates:

- `public.push_subscriptions` with RLS (users can only read/update/delete their own rows).
- `public.save_push_subscription(...)` RPC (security definer) that binds an endpoint to the caller's uid, moving it if the browser was previously bound to another uid.

### 2. Generate VAPID keys

```sh
npx web-push generate-vapid-keys
```

Copy the public and private keys.

### 3. Vercel environment variables

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public key; needed at build time (client uses it to subscribe). |
| `VAPID_PRIVATE_KEY` | Secret; server-only. |
| `VAPID_SUBJECT` | `mailto:you@example.com` (or an https contact URL). |
| `PUSH_WEBHOOK_SECRET` | Long random string shared with the Supabase webhook header. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key; server-only (reads subscriptions, deletes stale ones). |

Redeploy after setting the variables (the public VAPID key is inlined into the client bundle).

### 4. Supabase database webhook

Dashboard → **Database → Webhooks → Create a new hook**:

- Table: `public.lakads`
- Events: `Update` (optionally `Insert`; inserts are ignored by the route)
- Type: HTTP Request, `POST`
- URL: `https://<your-domain>/api/push/notify`
- Headers: `x-webhook-secret: <PUSH_WEBHOOK_SECRET>`
- Body: JSON with `record` and `old_record`

For testing you can point the URL at a Vercel preview deployment; switch to the production URL before release.

## Client requirements

- **Android / desktop Chrome, Edge, Firefox**: works in the installed PWA or a browser tab. HTTPS (or `localhost`) required.
- **iOS / iPadOS 16.4+ Safari**: works **only after Add to Home Screen**. The Preferences toggle shows the install hint otherwise.
- Permission is requested only when the user taps the toggle in Profile → Notifications.
- If permission was blocked, the user has to re-enable it from the browser's site settings (the section shows a hint).
- Local LAN IPs over plain `http://` are insecure contexts: camera-style restrictions apply, so test push on `localhost` or HTTPS.

## Manual test recipe

1. Deploy (or use a preview URL) with the env vars + webhook configured.
2. On your phone: open the site in Chrome → Profile → Notifications → turn **Nudge & trip alerts** on → allow notifications.
3. On another device/account (or send a nudge from a member who has your uid claimed as the debtor recipient) trigger a real synced trip update:
   - easiest: another claimed member sends a nudge → your phone should get “{name} nudged you for ₱…”.
4. Tap the notification → Tally opens on the Settle tab with the payment card highlighted.
5. Check “Payment marked as sent”, “All settled”, approvals, etc. by exercising those flows in a synced trip.

## Debugging

- `GET /api/push/notify` is not supported; test with a POST containing `x-webhook-secret` and a `{ record, old_record }` payload.
- Route logs (`console.error`) show missing env or send failures in Vercel → Functions logs.
- Stale subscriptions (404/410 from the push service) are removed automatically by the route.
- If the app does not show an updated service worker, close/reopen the installed PWA; `CACHE` in `public/sw.js` is bumped when the SW changes.
