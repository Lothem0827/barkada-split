"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { TallyMascot } from "@/components/barkada/tally-mascot"
import { WrappedCard } from "@/components/barkada/wrapped-card"
import { MemberAvatar } from "@/components/barkada/member-avatar"
import { Button } from "@/components/ui/button"
import { DeferredImage } from "@/components/ui/deferred-image"
import { fmtDate, peso, pesoParts, wrappedStats } from "@/lib/calc"
import { getWrappedVerdict } from "@/lib/companion-ai"
import { getTripCoverPhoto, getTripCoverThumbUrl, memoryPhotosOf, type MemoryPhoto } from "@/lib/image-utils"
import { t } from "@/lib/i18n"
import { avatarToneForName } from "@/lib/avatar-tones"
import { activeMembers, memberName, type Lang, type Trip } from "@/lib/types"
import {
  wrappedFastestDetail,
  wrappedShareOfTrip,
  wrappedTampoDetail,
  type WrappedSlideId,
} from "@/lib/wrapped-story"
import { cn } from "cn"
import type { ReactNode } from "react"

function Polaroid({
  photo,
  tilt,
  className,
}: {
  photo: MemoryPhoto
  tilt: "left" | "right" | "none"
  className?: string
}) {
  return (
    <figure
      className={cn(
        "bg-card p-1.5 shadow-md",
        tilt === "left" && "-rotate-2",
        tilt === "right" && "rotate-2",
        className
      )}
    >
      <DeferredImage src={photo.thumbUrl || photo.url} alt="" className="aspect-square w-full object-cover" />
      {photo.caption ? (
        <figcaption className="mt-1 truncate px-0.5 text-center text-2xs text-paper-ink">
          {photo.caption}
        </figcaption>
      ) : (
        <figcaption className="mt-1 h-3" />
      )}
    </figure>
  )
}

function tripRange(trip: Trip, now: number, lang: Lang) {
  const stats = wrappedStats(trip, now)
  const range = stats.start
    ? fmtDate(stats.start) + (stats.days > 1 && stats.end ? " – " + fmtDate(stats.end) : "")
    : t(lang, "noLakad")
  return range + " · " + activeMembers(trip).length + " " + t(lang, "pax")
}

function IntroSlide({ trip, now, lang, pad }: { trip: Trip; now: number; lang: Lang; pad: string }) {
  const cover = getTripCoverPhoto(trip)
  const memory = memoryPhotosOf(trip)[0]
  const hero = cover || memory?.url || null
  const heroThumb = cover ? getTripCoverThumbUrl(trip) : memory?.thumbUrl
  const caption = memory?.url === hero ? memory.caption : undefined

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden bg-brand-strong px-6 pt-16 text-icon-light-fill", pad)}>
      <div className="pointer-events-none absolute top-28 -right-8 h-40 w-28 rotate-12 wrapped-stripes-intro" />
      <div className="pointer-events-none absolute -bottom-6 -left-8 h-36 w-28 -rotate-12 wrapped-stripes-intro" />
      <div className="relative z-10 flex flex-1 flex-col items-center text-center">
        <p className="rounded-full border border-icon-light-fill/40 px-3 py-1 text-2xs font-semibold tracking-widest">
          ★ {t(lang, "presents")} ★
        </p>
        <h2 className="mt-5 font-heading text-story-hero font-bold tracking-tight">
          LAKAD
          <br />
          WRAPPED
        </h2>
        <p className="mt-3 font-heading text-xl font-semibold wrap-break-word">{trip.name}</p>
        <p className="mt-1 text-sm text-icon-light-fill/80">{tripRange(trip, now, lang)}</p>
        {hero ? (
          <div className="relative mt-8 w-48 -rotate-3">
            <div className="bg-card p-2 shadow-lg">
              <DeferredImage src={heroThumb || hero} alt="" className="aspect-square w-full object-cover" />
              {caption ? (
                <p className="mt-1 truncate text-center text-2xs text-paper-ink">{caption}</p>
              ) : null}
            </div>
            <span className="absolute -right-3 -bottom-3 grid size-14 place-items-center rounded-full bg-meter-pending text-center text-2xs leading-tight font-bold text-icon-dark-fill">
              {t(lang, "wrappedHeroBadge")}
            </span>
          </div>
        ) : (
          <div className="mt-10 w-48 rounded-2xl border border-icon-light-fill/30 bg-brand-strong/40 px-4 py-8">
            <TallyMascot className="mx-auto size-16 rounded-2xl" />
            <p className="mt-3 text-sm text-icon-light-fill/80">{t(lang, "wrappedNoCover")}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function BigNumberSlide({ trip, now, lang, pad }: { trip: Trip; now: number; lang: Lang; pad: string }) {
  const stats = wrappedStats(trip, now)
  const amount = pesoParts(stats.total)

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden bg-paper px-6 pt-16 text-paper-ink", pad)}>
      <div className="pointer-events-none absolute top-8 -left-10 h-36 w-28 -rotate-12 wrapped-stripes-paper" />
      <div className="pointer-events-none absolute right-0 -bottom-4 h-32 w-24 rotate-12 wrapped-stripes-paper" />
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-xs font-semibold tracking-widest text-brand-strong">{t(lang, "wrappedSpent")}</p>
        <p className="mt-3 font-heading text-story-amount font-bold tabular-nums text-brand-strong">
          {amount.sign}
          {amount.whole}
          {amount.cents ? <span className="text-2xl">{amount.cents}</span> : null}
        </p>
        <p className="mt-2 text-sm text-text-subtitle">
          {t(lang, "wrappedSpentSub").replace("{name}", trip.name)}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-alert-success px-3 py-1 text-xs font-semibold text-alert-success-foreground">
            {t(lang, "wrappedPerHeadPill").replace("{amt}", peso(stats.perHead))}
          </span>
          <span className="rounded-full bg-alert-success px-3 py-1 text-xs font-semibold text-alert-success-foreground">
            {t(lang, "wrappedPerDayPill").replace("{amt}", peso(stats.perDay))}
          </span>
        </div>
        <p className="mt-3 rounded-full bg-surface-neutral px-3 py-1 text-xs font-medium text-text-heading">
          {t(lang, "wrappedReceiptsDays")
            .replace("{n}", String(stats.count))
            .replace("{d}", String(stats.days))}
        </p>
      </div>
    </div>
  )
}

function MemoriesSlide({
  trip,
  lang,
  interactive,
  pad,
  onAddPhotos,
}: {
  trip: Trip
  lang: Lang
  interactive: boolean
  pad: string
  onAddPhotos: () => void
}) {
  const photos = memoryPhotosOf(trip).slice(0, 6)
  const tilts: Array<"left" | "right" | "none"> = ["left", "right", "right", "left", "left", "right"]

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden bg-paper px-5 pt-16 text-paper-ink", pad)}>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <h2 className="text-center font-heading text-2xl font-bold">{t(lang, "wrappedMemories")}</h2>
        {photos.length ? (
          <p className="mt-1 text-center text-xs text-text-subtitle">
            {t(lang, "wrappedMoments").replace("{n}", String(photos.length))}
          </p>
        ) : null}
        {photos.length ? (
          <div
            className={cn(
              "mt-4 grid min-h-0 flex-1 content-center gap-3",
              photos.length === 1 ? "grid-cols-1 px-10" : "grid-cols-2"
            )}
          >
            {photos.map((photo, index) => (
              <Polaroid key={photo.url} photo={photo} tilt={tilts[index] ?? "none"} />
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-paper-line bg-card px-6 py-10 text-center">
            <TallyMascot className="size-16 rounded-2xl" />
            <p className="mt-4 text-sm text-text-subtitle">{t(lang, "wrappedNoMemories")}</p>
          </div>
        )}
        {interactive ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-story-stop=""
            className="mx-auto mt-4 mb-2 min-h-10 border-brand-strong bg-card text-brand-strong"
            onClick={(event) => {
              event.stopPropagation()
              onAddPhotos()
            }}
          >
            <DesignIcon name="image" data-icon="inline-start" />
            {photos.length ? t(lang, "wrappedAddPhotos") : t(lang, "wrappedAddMemories")}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function AwardCard({
  tone,
  tag,
  name,
  kicker,
  stat,
  line,
  pad,
}: {
  tone: "forest" | "libre" | "fast" | "tampo" | "zero"
  tag: string
  name: string
  kicker: string
  stat: ReactNode
  line: string
  pad: string
}) {
  const backdrop =
    tone === "forest"
      ? "bg-wrapped-forest"
      : tone === "libre"
        ? "bg-brand-muted"
        : tone === "fast"
          ? "bg-brand-strong"
          : tone === "tampo"
            ? "bg-icon-dark-fill"
            : "bg-brand-strong"

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden px-6 pt-16", pad, backdrop)}>
      <div className="relative z-10 mx-auto flex w-full max-w-72 -rotate-2 flex-col overflow-hidden rounded-3xl bg-card shadow-xl">
        <div className="wrapped-award-ribbon absolute inset-y-0 right-0 flex w-8 items-center justify-center">
          <span className="rotate-90 text-2xs font-bold tracking-widest whitespace-nowrap text-brand-strong">
            LAKAD WRAPPED
          </span>
        </div>
        <div className="flex flex-col items-center px-6 pt-6 pr-12 pb-5 text-center">
          {tone === "zero" ? (
            <TallyMascot className="size-16 rounded-2xl" />
          ) : (
            <span className="relative">
              <MemberAvatar name={name} tone={avatarToneForName(name)} className="size-16 text-xl" />
              <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-meter-pending text-2xs font-bold text-icon-dark-fill">
                ★
              </span>
            </span>
          )}
          <p className="mt-4 rounded-full bg-alert-success px-3 py-1 text-2xs font-bold tracking-widest text-alert-success-foreground">
            {tag}
          </p>
          <p className="mt-3 font-heading text-3xl font-bold wrap-break-word text-text-heading">{name}</p>
          <p className="mt-1 text-xs text-text-subtitle">{kicker}</p>
          <div className="mt-4 w-full rounded-2xl bg-surface-neutral px-3 py-3">
            {typeof stat === "string" ? (
              <p className="font-heading text-xl font-bold tabular-nums text-brand-strong">{stat}</p>
            ) : (
              stat
            )}
          </div>
        </div>
      </div>
      <p className="relative z-10 mt-6 text-center text-sm text-icon-light-fill/90 italic">{line}</p>
    </div>
  )
}

function AwardSlide({
  trip,
  now,
  lang,
  kind,
  pad,
}: {
  trip: Trip
  now: number
  lang: Lang
  kind: "financier" | "libre" | "fastest" | "tampo"
  pad: string
}) {
  const stats = wrappedStats(trip, now)
  const nameOf = (id: string) => memberName(trip, id)

  if (kind === "financier" && stats.financier) {
    const share = wrappedShareOfTrip(stats.financier.value, stats.total)
    return (
      <AwardCard
        tone="forest"
        tag={t(lang, "financier")}
        name={nameOf(stats.financier.id)}
        kicker={tripRange(trip, now, lang)}
        stat={
          <div className="grid grid-cols-2 gap-2 text-center">
            <div>
              <p className="text-2xs font-semibold tracking-widest text-text-subtitle">
                {t(lang, "inabono").toUpperCase()}
              </p>
              <p className="font-heading text-lg font-bold tabular-nums text-brand-strong">
                {peso(stats.financier.value)}
              </p>
            </div>
            <div>
              <p className="text-2xs font-semibold tracking-widest text-text-subtitle">
                {t(lang, "wrappedShareOfTrip")}
              </p>
              <p className="font-heading text-lg font-bold tabular-nums text-brand-strong">{share}%</p>
            </div>
          </div>
        }
        line={t(lang, "wrappedFinancierLine")}
        pad={pad}
      />
    )
  }

  if (kind === "libre" && stats.libreMagnet) {
    return (
      <AwardCard
        tone="libre"
        tag={t(lang, "libreMagnet")}
        name={nameOf(stats.libreMagnet.id)}
        kicker={tripRange(trip, now, lang)}
        stat={stats.libreMagnet.value + "× " + t(lang, "nilibre")}
        line={t(lang, "wrappedLibreLine")}
        pad={pad}
      />
    )
  }

  if (kind === "fastest" && stats.fastest) {
    return (
      <AwardCard
        tone="fast"
        tag={t(lang, "fastest")}
        name={nameOf(stats.fastest.id)}
        kicker={tripRange(trip, now, lang)}
        stat={wrappedFastestDetail(stats, lang)}
        line={t(lang, "wrappedFastestLine")}
        pad={pad}
      />
    )
  }

  if (stats.tampo) {
    return (
      <AwardCard
        tone="tampo"
        tag={t(lang, "tampoLegend")}
        name={nameOf(stats.tampo.id)}
        kicker={tripRange(trip, now, lang)}
        stat={wrappedTampoDetail(stats, lang)}
        line={t(lang, "wrappedTampoLine")}
        pad={pad}
      />
    )
  }

  return (
    <AwardCard
      tone="zero"
      tag={t(lang, "wrappedZeroTampo")}
      name={t(lang, "wrappedZeroTampoName")}
      kicker={tripRange(trip, now, lang)}
      stat={t(lang, "noTampo")}
      line={t(lang, "wrappedZeroTampoDetail")}
      pad={pad}
    />
  )
}

function VerdictSlide({
  trip,
  now,
  lang,
  seed,
  interactive,
  pad,
  onNewRoast,
}: {
  trip: Trip
  now: number
  lang: Lang
  seed: number
  interactive: boolean
  pad: string
  onNewRoast: () => void
}) {
  const verdict = getWrappedVerdict(trip, now, seed)
  return (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden wrapped-verdict-wash px-6 pt-16 text-text-heading", pad)}>
      <div className="relative z-10 flex flex-1 flex-col items-center text-center">
        <TallyMascot className="size-20 rounded-3xl" />
        <p className="mt-3 rounded-full bg-card/80 px-3 py-1 text-2xs font-bold tracking-widest text-brand-strong">
          {t(lang, "wrappedVerdictTitle")}
        </p>
        <blockquote className="mt-5 w-full rounded-3xl bg-card px-5 py-6 text-left shadow-md">
          <p className="font-heading text-4xl leading-none text-brand-strong">“</p>
          <p className="mt-1 text-lg leading-snug font-medium wrap-break-word">{verdict}</p>
          <p className="mt-4 text-xs text-text-subtitle">{t(lang, "wrappedVerdictFooter")}</p>
        </blockquote>
        {interactive ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-story-stop=""
            className="mt-5 min-h-10 border-brand-strong bg-card text-brand-strong"
            onClick={(event) => {
              event.stopPropagation()
              onNewRoast()
            }}
          >
            {t(lang, "wrappedNewRoast")}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function ReceiptSlide({
  trip,
  now,
  lang,
  interactive,
  pad,
}: {
  trip: Trip
  now: number
  lang: Lang
  interactive: boolean
  pad: string
}) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col overflow-hidden bg-paper px-4 pt-14", pad)}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <WrappedCard trip={trip} now={now} lang={lang} interactive={interactive} />
      </div>
    </div>
  )
}

export function WrappedStorySlide({
  id,
  trip,
  now,
  lang,
  seed,
  interactive,
  chrome = true,
  onAddPhotos,
  onNewRoast,
}: {
  id: WrappedSlideId
  trip: Trip
  now: number
  lang: Lang
  seed: number
  interactive: boolean
  chrome?: boolean
  onAddPhotos: () => void
  onNewRoast: () => void
}) {
  const pad = chrome ? "pb-28" : "pb-6"
  if (id === "intro") return <IntroSlide trip={trip} now={now} lang={lang} pad={pad} />
  if (id === "bigNumber") return <BigNumberSlide trip={trip} now={now} lang={lang} pad={pad} />
  if (id === "memories") {
    return (
      <MemoriesSlide
        trip={trip}
        lang={lang}
        interactive={interactive}
        pad={pad}
        onAddPhotos={onAddPhotos}
      />
    )
  }
  if (id === "financier" || id === "libre" || id === "fastest" || id === "tampo") {
    return <AwardSlide trip={trip} now={now} lang={lang} kind={id} pad={pad} />
  }
  if (id === "verdict") {
    return (
      <VerdictSlide
        trip={trip}
        now={now}
        lang={lang}
        seed={seed}
        interactive={interactive}
        pad={pad}
        onNewRoast={onNewRoast}
      />
    )
  }
  return <ReceiptSlide trip={trip} now={now} lang={lang} interactive={interactive} pad={pad} />
}
