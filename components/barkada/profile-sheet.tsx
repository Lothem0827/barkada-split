"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ChevronDownIcon,
  ChevronRightIcon,
  InfoIcon,
  LogOutIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  XIcon,
} from "lucide-react"

import { GcashMark, GoogleMark } from "@/components/barkada/brand-mark"
import { PersonaOption } from "@/components/barkada/persona-option"
import { PreferenceField } from "@/components/barkada/preference-field"
import { PreferenceSection } from "@/components/barkada/preference-section"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { toast } from "@/components/ui/toast"
import { sanitizeGcash } from "@/lib/gcash"
import { linkGoogleCopyKey, t, type CopyKey } from "@/lib/i18n"
import { sampleReminder } from "@/lib/reminders"
import { useBarkada, useBarkadaStore } from "@/lib/store"
import {
  getAuthUser,
  isSupabaseConfigured,
  linkGoogle,
  signOutDevice,
} from "@/lib/supabase"
import {
  PERSONAS,
  activeMembers,
  initial,
  memberName,
  type Persona,
} from "@/lib/types"
import { cn } from "cn"

const PERSONA_COPY: Record<Persona, CopyKey> = {
  default: "personaDefault",
  conyo: "personaConyo",
  tita: "personaTita",
  corporate: "personaCorporate",
  guilttrip: "personaGuilt",
}

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

export function useGoogleAccount() {
  const mockGoogleEmail = useBarkadaStore((store) => store.state.mockGoogleEmail)
  const [email, setEmail] = useState("")
  const [google, setGoogle] = useState(false)

  const refresh = useCallback(() => {
    if (!isSupabaseConfigured()) {
      setEmail("")
      setGoogle(false)
      return
    }
    void getAuthUser().then((user) => {
      setEmail(user.email)
      setGoogle(user.google)
    })
  }, [])

  useEffect(() => {
    refresh()
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh()
    }
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("focus", onVisible)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("focus", onVisible)
    }
  }, [refresh])

  const linkedEmail = email || mockGoogleEmail
  return { email: linkedEmail, linked: google || !!linkedEmail, refresh }
}

export function ProfilePill({ onClick }: { onClick: () => void }) {
  const { state, trip } = useBarkada()
  const fromTrip = trip ? memberName(trip, state.as) : ""
  const name = state.profile.name || fromTrip || t(state.lang, "openProfile")
  const mark = initial(name)

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t(state.lang, "openProfile")}
      className="flex shrink-0 items-center gap-1 rounded-xl bg-card py-1 pr-2 pl-1 transition active:scale-95"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-sm font-extrabold text-brand-foreground">
        {mark}
      </span>
      <ChevronDownIcon className="size-4 text-muted-foreground" aria-hidden />
    </button>
  )
}

export function ViewAsBar({ className }: { className?: string }) {
  const { state, trip, setAs } = useBarkada()
  const { lang, as } = state
  if (!trip) return null

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span className="text-sm font-medium text-muted-foreground">{t(lang, "viewAs")}</span>
      <div className="no-scrollbar -mx-4 min-w-0 overflow-x-auto overscroll-x-contain snap-x px-4">
        <ToggleGroup
          variant="outline"
          spacing={2}
          className="max-w-none flex-nowrap"
          value={[as]}
          onValueChange={(next) => {
            const picked = next[next.length - 1]
            if (!picked) return
            const result = setAs(picked)
            toast.add({ title: result.message, timeout: 1800 })
          }}
        >
          {activeMembers(trip).map((member) => (
            <ToggleGroupItem key={member.id} value={member.id} className="min-h-10 shrink-0 snap-start px-3.5">
              {member.name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const {
    state,
    saveProfile,
    setPersona,
    setRecoveryPin,
    setMockGoogleEmail,
    setAuthUid,
    signOutLocal,
  } = useBarkada()
  const { lang, profile, persona, recoveryPinHash } = state
  const { email, linked, refresh } = useGoogleAccount()
  const [name, setName] = useState(profile.name)
  const [gcash, setGcash] = useState(profile.gcash)
  const [pin, setPin] = useState("")
  const [personaOpen, setPersonaOpen] = useState(false)
  const [signOutArmed, setSignOutArmed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(profile.name)
    setGcash(profile.gcash)
    setPin("")
    setPersonaOpen(false)
    setSignOutArmed(false)
  }, [open, profile])

  function notify(message: string) {
    toast.add({ title: message, timeout: 1800 })
  }

  function resetDrafts() {
    setName(profile.name)
    setGcash(profile.gcash)
    setPin("")
    setPersonaOpen(false)
    notify(t(lang, "resetPrefsDone"))
  }

  function saveAll() {
    const result = saveProfile({
      name,
      gcash,
      avatar: profile.avatar,
      persona,
      bankNote: profile.bankNote,
    })
    if (pin) {
      void setRecoveryPin(pin).then((pinResult) => {
        notify(pinResult.ok ? result.message : pinResult.message)
        if (pinResult.ok) setPin("")
      })
      return
    }
    notify(result.message)
  }

  function linkAccount() {
    if (!isSupabaseConfigured()) {
      setMockGoogleEmail(email || "bea@gmail.com")
      notify(t(lang, "mockGoogleOn"))
      return
    }
    void linkGoogle().then((result) => {
      toast.add({
        title: t(lang, linkGoogleCopyKey(result.reason)),
        timeout: result.ok ? 1800 : 4200,
      })
      refresh()
    })
  }

  function confirmSignOut() {
    if (busy) return
    setBusy(true)
    void (async () => {
      const local = signOutLocal()
      if (isSupabaseConfigured()) {
        const session = await signOutDevice()
        if (session.ok && session.newUid) setAuthUid(session.newUid)
      }
      notify(local.message || t(lang, "signOutDone"))
      onOpenChange(false)
      router.replace("/onboarding")
    })().finally(() => setBusy(false))
  }

  const preview = sampleReminder(persona, "tl", name || profile.name || "Carl")
    .split("\n")
    .filter(Boolean)
    .slice(0, 2)
    .join(" ")

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto bg-muted">
        <DrawerHeader className="px-4 py-5">
          <div className="flex items-center justify-between gap-2 text-left">
            <DrawerTitle className="font-heading text-2xl font-bold text-foreground">
              {t(lang, "profileTitle")}
            </DrawerTitle>
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 rounded-header bg-card hover:bg-card/80"
              aria-label={t(lang, "done")}
              onClick={() => onOpenChange(false)}
            >
              <XIcon className="size-5" />
            </Button>
          </div>
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pb-4">
          <div className="flex flex-col gap-5">
            <PreferenceSection title={t(lang, "identitySection")}>
              <PreferenceField label={t(lang, "obNick")}>
                <Input
                  id="profile-nick"
                  enterKeyHint="next"
                  maxLength={24}
                  value={name}
                  placeholder={t(lang, "obNickPh")}
                  onChange={(event) => setName(event.target.value)}
                  className={fieldInputClass}
                />
              </PreferenceField>

              <PreferenceField
                label={t(lang, "defaultPersona")}
                className="gap-2 p-2"
                trailing={
                  <div className="flex shrink-0 items-center gap-2">
                    <PersonaOption
                      label={t(lang, PERSONA_COPY[persona])}
                      selected
                      onClick={() => setPersonaOpen((open) => !open)}
                    />
                    <button
                      type="button"
                      aria-expanded={personaOpen}
                      aria-label={t(lang, "defaultPersona")}
                      className="flex size-5 items-center justify-center text-muted-foreground"
                      onClick={() => setPersonaOpen((open) => !open)}
                    >
                      <ChevronRightIcon
                        className={cn("size-5 transition", personaOpen ? "rotate-90" : "")}
                        aria-hidden
                      />
                    </button>
                  </div>
                }
                footer={
                  <div className="flex w-full flex-col gap-2">
                    {personaOpen ? (
                      <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 pb-1">
                        {PERSONAS.map((item) => (
                          <PersonaOption
                            key={item.id}
                            label={t(lang, PERSONA_COPY[item.id])}
                            selected={persona === item.id}
                            onClick={() => {
                              setPersona(item.id)
                              setPersonaOpen(false)
                            }}
                          />
                        ))}
                      </div>
                    ) : null}
                    <div className="rounded-2xl bg-muted p-4 text-center text-sm font-medium text-muted-foreground">
                      {preview}
                    </div>
                  </div>
                }
              />
            </PreferenceSection>

            <PreferenceSection
              title={t(lang, "paymentMethodSection")}
              action={
                <Button
                  type="button"
                  variant="brandLink"
                  className="h-auto gap-1.5 p-0"
                  onClick={() => notify(t(lang, "addPaymentSoon"))}
                >
                  <PlusIcon className="size-4.5" aria-hidden />
                  {t(lang, "addPaymentMethod")}
                </Button>
              }
            >
              <PreferenceField label={t(lang, "defaultGcash")} prefix={<GcashMark />}>
                <Input
                  id="profile-gcash"
                  type="tel"
                  inputMode="tel"
                  enterKeyHint="next"
                  maxLength={16}
                  value={gcash}
                  placeholder="0917-XXX-XXXX"
                  onChange={(event) => setGcash(sanitizeGcash(event.target.value))}
                  className={cn(fieldInputClass, "font-mono")}
                />
              </PreferenceField>
            </PreferenceSection>

            <PreferenceSection
              title={t(lang, "accountSection")}
              action={
                linked ? (
                  signOutArmed ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto p-0 text-base font-semibold text-muted-foreground"
                        disabled={busy}
                        onClick={() => setSignOutArmed(false)}
                      >
                        {t(lang, "cancel")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto gap-1.5 p-0 text-base font-semibold text-destructive"
                        disabled={busy}
                        onClick={confirmSignOut}
                      >
                        {t(lang, "signOutSure")}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto gap-1.5 p-0 text-base font-semibold text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => setSignOutArmed(true)}
                    >
                      <LogOutIcon className="size-4.5" aria-hidden />
                      {t(lang, "signOut")}
                    </Button>
                  )
                ) : null
              }
            >
              {linked ? (
                <PreferenceField label={t(lang, "syncedGoogle")} prefix={<GoogleMark />}>
                  <p className="truncate text-base font-bold text-foreground">{email}</p>
                </PreferenceField>
              ) : (
                <PreferenceField label={t(lang, "guestBadge")}>
                  <Button
                    type="button"
                    variant="brandLink"
                    className="h-auto justify-start gap-2 p-0"
                    onClick={linkAccount}
                  >
                    <GoogleMark />
                    {t(lang, "linkGoogle")}
                  </Button>
                </PreferenceField>
              )}

              <PreferenceField
                label={t(lang, "recoveryPin")}
                labelEnd={
                  <button
                    type="button"
                    className="text-muted-foreground"
                    aria-label={t(lang, "recoveryPin")}
                    onClick={() => notify(t(lang, "recoveryPinHint"))}
                  >
                    <InfoIcon className="size-5" aria-hidden />
                  </button>
                }
              >
                <Input
                  id="profile-pin"
                  type="tel"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  placeholder={recoveryPinHash ? "••••" : t(lang, "claimPinPh")}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  className={cn(fieldInputClass, "font-heading tracking-code")}
                />
              </PreferenceField>
            </PreferenceSection>
          </div>
        </div>

        <div className="shrink-0 px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-2">
          <div className="flex w-full gap-2">
            <Button type="button" variant="inverse" size="dock" onClick={resetDrafts}>
              <RotateCcwIcon className="size-4" aria-hidden />
              {t(lang, "resetPrefs")}
            </Button>
            <Button type="button" variant="brand" size="dock" onClick={saveAll}>
              <SaveIcon className="size-4" aria-hidden />
              {t(lang, "save")}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
