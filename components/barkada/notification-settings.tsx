"use client"

import { useEffect, useState } from "react"

import { PreferenceSection } from "@/components/barkada/preference-section"
import { PreferenceSwitchRow } from "@/components/barkada/preference-switch-row"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { cn } from "cn"
import { t, type CopyKey } from "@/lib/i18n"
import {
  DEFAULT_PUSH_PREFS,
  type PushCategory,
  type PushPrefs,
} from "@/lib/push-notify"
import {
  disablePush,
  enablePush,
  loadPushState,
  updatePushPrefs,
  type PushSupport,
} from "@/lib/push"
import type { Lang } from "@/lib/types"

const CATEGORY_ROWS: { id: PushCategory; label: CopyKey; desc: CopyKey }[] = [
  { id: "nudge", label: "notifCatNudge", desc: "notifCatNudgeDesc" },
  { id: "payment", label: "notifCatPayment", desc: "notifCatPaymentDesc" },
  { id: "approval", label: "notifCatApproval", desc: "notifCatApprovalDesc" },
  { id: "trip", label: "notifCatTrip", desc: "notifCatTripDesc" },
  { id: "milestone", label: "notifCatMilestone", desc: "notifCatMilestoneDesc" },
]

export function NotificationSettings({ lang }: { lang: Lang }) {
  const [support, setSupport] = useState<PushSupport>("unsupported")
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    "default"
  )
  const [subscribed, setSubscribed] = useState(false)
  const [endpoint, setEndpoint] = useState("")
  const [prefs, setPrefs] = useState<PushPrefs>({ ...DEFAULT_PUSH_PREFS })
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void loadPushState(lang).then((state) => {
      if (cancelled) return
      setSupport(state.support)
      setPermission(state.permission)
      setSubscribed(state.subscribed)
      setEndpoint(state.endpoint)
      setPrefs(state.prefs)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [lang])

  async function toggleMaster(on: boolean) {
    if (busy || support !== "ok") return
    setBusy(true)
    try {
      if (on) {
        const result = await enablePush(lang, prefs)
        if (!result.ok) {
          if (result.permission) setPermission(result.permission)
          toast.add({
            title: t(
              lang,
              result.permission === "denied" ? "notifStatusDenied" : "notifEnableFailed"
            ),
            timeout: 2800,
          })
          return
        }
        setPermission("granted")
        setSubscribed(true)
        setEndpoint(result.endpoint)
      } else {
        await disablePush()
        setSubscribed(false)
        setEndpoint("")
      }
    } catch {
      toast.add({ title: t(lang, "notifEnableFailed"), timeout: 2800 })
    } finally {
      setBusy(false)
    }
  }

  async function toggleCategory(id: PushCategory, value: boolean) {
    const next = { ...prefs, [id]: value }
    setPrefs(next)
    if (!endpoint) return
    const saved = await updatePushPrefs(endpoint, next)
    if (!saved) {
      setPrefs(prefs)
      toast.add({ title: t(lang, "notifEnableFailed"), timeout: 2400 })
    }
  }

  const statusDescription = (() => {
    if (support === "not-configured") return t(lang, "notifStatusNotConfigured")
    if (support === "unsupported") return t(lang, "notifStatusUnsupported")
    if (support === "needs-install") return t(lang, "notifStatusNeedsInstall")
    if (permission === "denied") return t(lang, "notifStatusDenied")
    if (busy) return t(lang, "notifEnabling")
    if (subscribed) return t(lang, "notifStatusGranted")
    return t(lang, "notifMasterDesc")
  })()

  return (
    <PreferenceSection title={t(lang, "notificationsSection")}>
      <PreferenceSwitchRow
        title={t(lang, "notifMasterTitle")}
        description={statusDescription}
        checked={support === "ok" && permission === "granted" && subscribed}
        onCheckedChange={(checked) => void toggleMaster(checked)}
        className={cn(
          "rounded-3xl bg-card",
          (support !== "ok" || permission === "denied" || !ready) && "opacity-70"
        )}
      />
      {support === "ok" && subscribed
        ? CATEGORY_ROWS.map((row) => (
            <div
              key={row.id}
              className="flex w-full items-center justify-between gap-3 rounded-3xl bg-card px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground">{t(lang, row.label)}</p>
                <p className="text-xs text-muted-foreground">{t(lang, row.desc)}</p>
              </div>
              <Switch
                checked={prefs[row.id]}
                onCheckedChange={(checked) => void toggleCategory(row.id, checked)}
              />
            </div>
          ))
        : null}
    </PreferenceSection>
  )
}
