"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { appHeaderClassName } from "@/components/barkada/app-header"
import {
  BarkadaMemberInput,
  type BarkadaMemberInputHandle,
} from "@/components/barkada/barkada-member-input"
import { PreferenceField } from "@/components/barkada/preference-field"
import { DesignIcon } from "@/components/design-system/icons"
import { FieldError } from "@/components/ui/field"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { TallyButton } from "@/components/ui/tally-button"
import { t } from "@/lib/i18n"
import { markJustCreated } from "@/lib/join-code"
import { recentBarkadaNames } from "@/lib/member-names"
import { useBarkada } from "@/lib/store"
import { activeMembers, nameKey } from "@/lib/types"
import { cn } from "cn"

const PRESETS = [
  { emoji: "🏖️", key: "obPresetBeach" as const },
  { emoji: "⛰️", key: "obPresetHike" as const },
  { emoji: "🍻", key: "obPresetBgc" as const },
  { emoji: "🥟", key: "obPresetFood" as const },
]

const fieldInputClass =
  "h-auto min-h-0 rounded-none border-0 bg-transparent p-0 text-base font-bold text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0"

export function CreateTripFlow({
  tripId,
  addMembers,
}: {
  tripId?: string
  addMembers?: boolean
}) {
  const router = useRouter()
  const store = useBarkada()
  const { lang, profile, onboarded, lakads, as } = store.state
  const trip = tripId ? lakads.find((item) => item.id === tripId) : undefined
  const phase = !trip ? "name" : addMembers ? "members" : "created"
  const [tripName, setTripName] = useState("")
  const [youDraft, setYouDraft] = useState("")
  const [friends, setFriends] = useState<string[]>([])
  const [error, setError] = useState("")
  const [isCreating, setIsCreating] = useState(false)
  const creatingRef = useRef(false)
  const rosterRef = useRef<BarkadaMemberInputHandle>(null)
  const fallbackName =
    lakads.flatMap((item) => item.members).find((member) => member.id === as)?.name.trim() || ""
  const youName = profile.name.trim() || fallbackName || youDraft.trim()
  const roster = trip ? activeMembers(trip) : []
  const extraKey = roster
    .filter((member) => member.id !== trip?.treasurer)
    .map((member) => member.name)
    .join("\n")
  const extras = extraKey ? extraKey.split("\n") : []
  const suggestions = useMemo(
    () => recentBarkadaNames(lakads, youName, extras),
    [lakads, youName, extraKey]
  )

  useEffect(() => {
    if (phase !== "members") return
    setFriends(extraKey ? extraKey.split("\n") : [])
  }, [phase, trip?.id, extraKey])

  useEffect(() => {
    if (!tripId) {
      creatingRef.current = false
      setIsCreating(false)
    }
  }, [tripId])

  useEffect(() => {
    if (!onboarded && !profile.name.trim()) {
      router.replace("/onboarding")
      return
    }
    if (!tripId) return
    if (!trip) {
      router.replace(onboarded ? "/" : "/onboarding")
      return
    }
    store.openTrip(trip.id)
  }, [onboarded, profile.name, tripId, trip?.id, router, store.openTrip])

  function enterTrip(id: string) {
    markJustCreated(id)
    router.replace("/lakad/" + id)
  }

  function addNamedMembers(names: string[]) {
    if (!trip) return false
    store.openTrip(trip.id)
    const existing = new Set(activeMembers(trip).map((member) => nameKey(member.name)))
    for (const name of names) {
      if (existing.has(nameKey(name))) continue
      const result = store.addMember(name, "", false)
      if (!result.ok) {
        setError(result.message)
        return false
      }
      existing.add(nameKey(name))
    }
    return true
  }

  function commitMembers() {
    const next = rosterRef.current?.commitDraft() ?? friends
    return addNamedMembers(next)
  }

  if (!onboarded && !profile.name.trim()) return null
  if (tripId && !trip) return null

  const headerTitle =
    phase === "members" ? t(lang, "addMember") : phase === "created" ? trip?.name || t(lang, "newTrip") : t(lang, "newTrip")

  return (
    <div className="h-dvh overflow-hidden bg-surface">
      <div className="flex h-full w-full flex-col bg-surface">
        <header className={cn(appHeaderClassName, "bg-transparent")}>
          {phase === "created" ? (
            <span className="size-10 shrink-0" aria-hidden />
          ) : (
            <IconButton
              icon="back"
              aria-label={t(lang, "back")}
              onClick={() => {
                setError("")
                if (phase === "members" && trip) {
                  if (!commitMembers()) return
                  router.replace("/create?trip=" + encodeURIComponent(trip.id))
                  return
                }
                router.replace(onboarded ? "/" : "/onboarding")
              }}
            />
          )}
          <p className="min-w-0 flex-1 text-center font-heading text-xl font-semibold text-text-heading wrap-break-word">
            {headerTitle}
          </p>
          <span className="size-10 shrink-0" aria-hidden />
        </header>

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-2 py-4">
          {phase === "name" ? (
            <div className="flex flex-col gap-2">
              <h1 className="px-2 font-heading text-3xl font-bold text-text-heading wrap-break-word">
                {t(lang, "tripName")}
              </h1>
              {!profile.name.trim() && !fallbackName ? (
                <PreferenceField label={t(lang, "yourName")}>
                  <Input
                    id="create-you-name"
                    enterKeyHint="next"
                    maxLength={24}
                    value={youDraft}
                    placeholder="Carl"
                    onChange={(event) => {
                      setYouDraft(event.target.value)
                      if (error) setError("")
                    }}
                    className={fieldInputClass}
                  />
                </PreferenceField>
              ) : null}
              <PreferenceField
                label={t(lang, "tripName")}
                footer={
                  <div className="flex flex-wrap gap-2">
                    <span className="sr-only">{t(lang, "obPresets")}</span>
                    {PRESETS.map((preset) => {
                      const label = t(lang, preset.key)
                      return (
                        <SelectChip
                          key={preset.key}
                          text={`${preset.emoji} ${label}`}
                          selected={tripName === label}
                          onClick={() => setTripName(label)}
                        />
                      )
                    })}
                  </div>
                }
              >
                <Input
                  id="create-trip-name"
                  enterKeyHint="done"
                  maxLength={60}
                  value={tripName}
                  placeholder="La Union Sunset Run"
                  onChange={(event) => {
                    setTripName(event.target.value)
                    if (error) setError("")
                  }}
                  className={fieldInputClass}
                />
              </PreferenceField>
            </div>
          ) : null}

          {phase === "created" && trip ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 px-2 text-center">
                <h1 className="font-heading text-3xl font-bold text-text-heading wrap-break-word">
                  {t(lang, "tripCreated")}
                </h1>
                <p className="text-sm text-muted-foreground">{t(lang, "tripCreatedHint")}</p>
              </div>
              <div className="flex flex-col gap-2">
                {roster.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 rounded-3xl bg-card px-4 py-3"
                  >
                    <TallyAvatar name={member.name} />
                    <p className="min-w-0 flex-1 font-semibold text-foreground wrap-break-word">
                      {member.name}
                      {member.id === trip.treasurer ? ` · ${t(lang, "obYouTreas")}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {phase === "members" && trip ? (
            <div className="flex flex-col gap-2">
              <PreferenceField label={t(lang, "obRoster")} className="overflow-visible">
                <BarkadaMemberInput
                  ref={rosterRef}
                  inputId="create-friend"
                  lang={lang}
                  names={friends}
                  onChange={(next) => {
                    setFriends(next)
                    if (error) setError("")
                  }}
                  self={{
                    name: youName,
                    avatar: profile.avatar,
                    label: t(lang, "obYouTreas"),
                  }}
                  suggestions={suggestions}
                />
              </PreferenceField>
            </div>
          ) : null}

          {error ? (
            <FieldError className="mt-4 px-2 text-alert-error-foreground">{error}</FieldError>
          ) : null}
        </main>

        <footer className="flex shrink-0 flex-col gap-2 px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {phase === "name" ? (
            <TallyButton
              type="button"
              size="lg"
              className="w-full"
              disabled={isCreating || !tripName.trim() || !youName}
              onClick={() => {
                if (creatingRef.current) return
                creatingRef.current = true
                setIsCreating(true)
                if (!profile.name.trim()) {
                  const saved = store.saveProfile({
                    name: youName,
                    gcash: profile.gcash,
                    avatar: profile.avatar,
                    persona: store.state.persona,
                  })
                  if (!saved.ok) {
                    creatingRef.current = false
                    setIsCreating(false)
                    setError(saved.message)
                    return
                  }
                }
                const result = store.createTrip(tripName, youName, [], profile.gcash)
                if (!result.ok || !result.tripId) {
                  creatingRef.current = false
                  setIsCreating(false)
                  setError(result.message)
                  return
                }
                router.replace("/create?trip=" + encodeURIComponent(result.tripId))
              }}
            >
              {t(lang, "createTrip")}
            </TallyButton>
          ) : null}
          {phase === "created" && trip ? (
            <>
              <TallyButton
                type="button"
                size="lg"
                className="w-full"
                onClick={() => router.replace("/create?trip=" + encodeURIComponent(trip.id) + "&add=1")}
              >
                <DesignIcon name="plus" data-icon="inline-start" />
                {t(lang, "addMembers")}
              </TallyButton>
              <TallyButton
                type="button"
                variant="link"
                className="w-full"
                onClick={() => enterTrip(trip.id)}
              >
                {t(lang, "skip")}
              </TallyButton>
            </>
          ) : null}
          {phase === "members" && trip ? (
            <TallyButton
              type="button"
              size="lg"
              className="w-full"
              onClick={() => {
                if (!commitMembers()) return
                enterTrip(trip.id)
              }}
            >
              {t(lang, "done")}
            </TallyButton>
          ) : null}
        </footer>
      </div>
    </div>
  )
}
