"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { appHeaderClassName } from "@/components/barkada/app-header"
import { JoinView } from "@/components/barkada/join-view"
import { PreferenceField } from "@/components/barkada/preference-field"
import { TallyMascot } from "@/components/barkada/tally-mascot"
import { DesignIcon } from "@/components/design-system/icons"
import { FieldError } from "@/components/ui/field"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyButton } from "@/components/ui/tally-button"
import { isValidGcash, sanitizeGcash } from "@/lib/gcash"
import { linkGoogleCopyKey, t } from "@/lib/i18n"
import { markJustCreated, parseJoinCodeFromInput } from "@/lib/join-code"
import { useBarkada, type OnboardDraft } from "@/lib/store"
import { signInWithGoogle } from "@/lib/supabase"
import { AVATARS, type Lang } from "@/lib/types"
import { cn } from "cn"

type Step = "intent" | "join" | "create" | "sync"

const QUICK_AVATARS = AVATARS.slice(0, 8)

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

const HOOKS = [
  { emoji: "🏝️", title: "obHook1Title", body: "obHook1Body" },
  { emoji: "🕯️", title: "obHook2Title", body: "obHook2Body" },
  { emoji: "🧾", title: "obHook3Title", body: "obHook3Body" },
] as const

function WelcomeCarousel({ lang }: { lang: Lang }) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const pausedRef = useRef(false)

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const onScroll = () => {
      const width = el.clientWidth
      if (!width) return
      setIndex(Math.min(HOOKS.length - 1, Math.max(0, Math.round(el.scrollLeft / width))))
    }
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => el.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = window.setInterval(() => {
      if (pausedRef.current) return
      const el = scrollerRef.current
      if (!el) return
      const next = (index + 1) % HOOKS.length
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" })
    }, 4000)
    return () => window.clearInterval(id)
  }, [index])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        ref={scrollerRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={t(lang, "obTagline")}
        className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
        onPointerDown={() => {
          pausedRef.current = true
        }}
        onFocus={() => {
          pausedRef.current = true
        }}
      >
        {HOOKS.map((hook) => (
          <section
            key={hook.title}
            className="flex w-full min-w-full shrink-0 snap-center flex-col items-center justify-center gap-3 px-2 text-center"
          >
            <span aria-hidden="true" className="text-6xl leading-none">
              {hook.emoji}
            </span>
            <h1 className="font-heading text-3xl font-bold text-text-heading wrap-break-word">
              {t(lang, hook.title)}
            </h1>
            <p className="text-sm text-muted-foreground">{t(lang, hook.body)}</p>
          </section>
        ))}
      </div>
      <div className="flex justify-center gap-1.5" aria-hidden>
        {HOOKS.map((hook, i) => (
          <span
            key={hook.title}
            className={`size-1.5 rounded-full ${i === index ? "bg-button-primary" : "bg-text-muted"}`}
          />
        ))}
      </div>
    </div>
  )
}

function emptyDraft(profile: { name: string; gcash: string; avatar: string }, persona: OnboardDraft["persona"]): OnboardDraft {
  return {
    name: profile.name,
    gcash: profile.gcash,
    avatar: profile.avatar || "😎",
    persona,
  }
}

function AvatarRow({
  value,
  onChange,
}: {
  value: string
  onChange: (avatar: string) => void
}) {
  return (
    <div className="no-scrollbar -mx-1 min-w-0 overflow-x-auto overscroll-x-contain snap-x py-1">
      <div className="flex w-max gap-2">
        {QUICK_AVATARS.map((avatar) => (
          <SelectChip
            key={avatar}
            text={avatar}
            selected={value === avatar}
            onClick={() => onChange(avatar)}
            className="snap-start"
          />
        ))}
      </div>
    </div>
  )
}

export function OnboardingView() {
  const router = useRouter()
  const store = useBarkada()
  const { lang, profile, persona, onboarded, activeId } = store.state
  const [step, setStep] = useState<Step>("intent")
  const [createPhase, setCreatePhase] = useState<"profile" | "trip">("profile")
  const [draft, setDraft] = useState<OnboardDraft>(() => emptyDraft(profile, persona))
  const [code, setCode] = useState("")
  const [joinShort, setJoinShort] = useState("")
  const [error, setError] = useState("")
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("step")
    if (next === "sync") setStep("sync")
  }, [])

  useEffect(() => {
    if (!onboarded) return
    router.replace(activeId ? "/lakad/" + activeId : "/")
  }, [onboarded, activeId, router])

  function notify(result: { ok: boolean; message: string; tripId?: string }) {
    if (!result.ok) {
      setError(result.message)
      return false
    }
    if (result.tripId) {
      markJustCreated(result.tripId)
      router.replace("/lakad/" + result.tripId)
    } else router.replace("/")
    return true
  }

  function go(next: Step) {
    setError("")
    if (next === "create") {
      if (profile.name.trim()) {
        router.push("/create")
        return
      }
      setCreatePhase("profile")
    }
    setStep(next)
  }

  function back() {
    setError("")
    if (step === "join" && joinShort) {
      setJoinShort("")
      return
    }
    go("intent")
  }

  async function startSync() {
    go("sync")
    setSyncing(true)
    const result = await signInWithGoogle({ selectAccount: true })
    setSyncing(false)
    if (!result.ok) {
      setError(t(lang, linkGoogleCopyKey(result.reason)))
    }
  }

  function finishSyncProfile() {
    if (!draft.name.trim()) {
      setError(t(lang, "needYourName"))
      return
    }
    if (!isValidGcash(draft.gcash)) {
      setError(t(lang, "badGcash"))
      return
    }
    const saved = store.saveProfile(draft)
    if (!saved.ok) {
      setError(saved.message)
      return
    }
    store.finishOnboarding()
    router.replace("/")
  }

  const nickReady = !!draft.name.trim()
  const gcashReady = isValidGcash(draft.gcash)
  const showCreateProfile = step === "create" && createPhase === "profile"
  const showJoinCode = step === "join" && !joinShort
  const stepTitle = t(
    lang,
    showCreateProfile
      ? "obProfileStep"
      : step === "sync"
        ? "obSyncAccount"
        : "obJoinStep"
  )

  return (
    <div className="h-dvh overflow-hidden bg-surface">
      <div className="flex h-full w-full flex-col bg-surface">
        {step === "intent" ? (
          <header className={cn(appHeaderClassName, "bg-transparent")}>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <TallyMascot size={40} />
              <p className="font-heading text-3xl font-bold text-foreground wrap-break-word">Tally</p>
            </div>
            <TallyButton
              type="button"
              variant="neutral"
              size="sm"
              onClick={() => {
                if (!notify(store.loadDemo())) return
              }}
            >
              {t(lang, "obTryDemo")}
            </TallyButton>
          </header>
        ) : (
          <header className={cn(appHeaderClassName, "bg-transparent")}>
            <IconButton icon="back" aria-label={t(lang, "back")} onClick={back} />
            <p className="min-w-0 flex-1 text-center font-heading text-xl font-semibold text-text-heading wrap-break-word">
              {stepTitle}
            </p>
            <span className="size-10 shrink-0" aria-hidden />
          </header>
        )}

        <main
          className={`flex min-h-0 min-w-0 flex-1 flex-col px-2 ${
            step === "intent" || (step === "join" && joinShort) ? "overflow-hidden py-2" : "overflow-y-auto py-4"
          }`}
        >
          {step === "intent" ? <WelcomeCarousel lang={lang} /> : null}

          {showCreateProfile ? (
            <div className="flex flex-col gap-2">
              <h1 className="px-2 font-heading text-3xl font-bold text-text-heading wrap-break-word">
                {t(lang, "obCreateProfileTitle")}
              </h1>
              <PreferenceField label={t(lang, "obTreasNick")}>
                <Input
                  id="ob-nick"
                  enterKeyHint="next"
                  maxLength={24}
                  value={draft.name}
                  placeholder={t(lang, "obNickPh")}
                  onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                  className={fieldInputClass}
                />
              </PreferenceField>
              <PreferenceField label={t(lang, "obAvatar")} className="overflow-visible">
                <AvatarRow
                  value={draft.avatar}
                  onChange={(avatar) => setDraft((current) => ({ ...current, avatar }))}
                />
              </PreferenceField>
              <PreferenceField label={t(lang, "obDefaultGcash")}>
                <Input
                  id="ob-gcash"
                  type="tel"
                  inputMode="tel"
                  enterKeyHint="next"
                  className={cn(fieldInputClass, "font-mono")}
                  maxLength={16}
                  value={draft.gcash}
                  placeholder="09XX XXX XXXX"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, gcash: sanitizeGcash(event.target.value) }))
                  }
                />
              </PreferenceField>
            </div>
          ) : null}

          {showJoinCode ? (
            <div className="flex flex-col gap-2">
              <h1 className="px-2 font-heading text-3xl font-bold text-text-heading wrap-break-word">
                {t(lang, "obJoinTitle")}
              </h1>
              <PreferenceField label={t(lang, "joinCodeLabel")}>
                <Input
                  id="ob-code"
                  className={cn(fieldInputClass, "font-mono")}
                  enterKeyHint="go"
                  spellCheck={false}
                  autoComplete="off"
                  value={code}
                  placeholder={t(lang, "joinCodePh")}
                  onChange={(event) => {
                    setCode(event.target.value)
                    setError("")
                  }}
                />
              </PreferenceField>
            </div>
          ) : null}

          {step === "join" && joinShort ? <JoinView code={joinShort} embedded /> : null}

          {step === "sync" ? (
            <div className="flex flex-col gap-2">
              <h1 className="px-2 font-heading text-3xl font-bold text-text-heading wrap-break-word">
                {syncing || profile.name.trim() ? t(lang, "obSyncing") : t(lang, "obSyncProfileTitle")}
              </h1>
              {syncing || profile.name.trim() ? (
                <p className="px-2 text-sm text-muted-foreground">{t(lang, "obSyncing")}</p>
              ) : (
                <>
                  <PreferenceField label={t(lang, "obTreasNick")}>
                    <Input
                      id="ob-sync-nick"
                      enterKeyHint="next"
                      maxLength={24}
                      value={draft.name}
                      placeholder={t(lang, "obNickPh")}
                      onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                      className={fieldInputClass}
                    />
                  </PreferenceField>
                  <PreferenceField label={t(lang, "obAvatar")} className="overflow-visible">
                    <AvatarRow
                      value={draft.avatar}
                      onChange={(avatar) => setDraft((current) => ({ ...current, avatar }))}
                    />
                  </PreferenceField>
                  <PreferenceField label={t(lang, "obDefaultGcash")}>
                    <Input
                      id="ob-sync-gcash"
                      type="tel"
                      inputMode="tel"
                      enterKeyHint="done"
                      className={cn(fieldInputClass, "font-mono")}
                      maxLength={16}
                      value={draft.gcash}
                      placeholder="09XX XXX XXXX"
                      onChange={(event) =>
                        setDraft((current) => ({ ...current, gcash: sanitizeGcash(event.target.value) }))
                      }
                    />
                  </PreferenceField>
                </>
              )}
            </div>
          ) : null}

          {error ? (
            <FieldError className="mt-4 px-2 text-alert-error-foreground">{error}</FieldError>
          ) : null}
        </main>

        {step === "intent" || showJoinCode || step === "create" || (step === "sync" && !syncing && !profile.name.trim()) ? (
          <footer className="flex shrink-0 flex-col gap-2 px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {step === "intent" ? (
              <div className="flex flex-col gap-3">
                <TallyButton type="button" variant="secondary" size="lg" className="w-full" onClick={() => go("join")}>
                  <DesignIcon name="qr" data-icon="inline-start" />
                  {t(lang, "obJoinCode")}
                </TallyButton>
                <p className="px-2 text-center text-sm text-muted-foreground">{t(lang, "obJoinCodeHint")}</p>
                <TallyButton type="button" variant="primary" size="lg" className="w-full" onClick={() => go("create")}>
                  <DesignIcon name="plus" data-icon="inline-start" />
                  {t(lang, "obStartLakad")}
                </TallyButton>
                <p className="px-2 text-center text-sm text-muted-foreground">{t(lang, "obStartLakadHint")}</p>
                <TallyButton
                  type="button"
                  variant="link"
                  className="w-full whitespace-normal"
                  onClick={() => void startSync()}
                >
                  {t(lang, "obSyncAccount")}
                </TallyButton>
              </div>
            ) : null}
            {showJoinCode ? (
              <TallyButton
                type="button"
                size="lg"
                className="w-full"
                disabled={!code.trim()}
                onClick={() => {
                  const short = parseJoinCodeFromInput(code)
                  if (!short) {
                    setError(t(lang, "joinCodeNeed"))
                    return
                  }
                  setError("")
                  setJoinShort(short)
                }}
              >
                {t(lang, "obJoinIn")}
              </TallyButton>
            ) : null}
            {showCreateProfile ? (
              <TallyButton
                type="button"
                size="lg"
                className="w-full"
                disabled={!nickReady || !gcashReady}
                onClick={() => {
                  setError("")
                  const saved = store.saveProfile(draft)
                  if (!saved.ok) {
                    setError(saved.message)
                    return
                  }
                  router.push("/create")
                }}
              >
                {t(lang, "obContinue")}
              </TallyButton>
            ) : null}
            {step === "sync" && !syncing && !profile.name.trim() ? (
              <TallyButton
                type="button"
                size="lg"
                className="w-full"
                disabled={!nickReady}
                onClick={finishSyncProfile}
              >
                {t(lang, "obContinue")}
              </TallyButton>
            ) : null}
          </footer>
        ) : null}
      </div>
    </div>
  )
}
