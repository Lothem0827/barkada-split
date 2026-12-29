"use client"

import { DesignIcon } from "@/components/design-system/icons"
import { useEffect, useImperativeHandle, useRef, useState } from "react"
import { LightbulbIcon } from "lucide-react"

import { FieldDescription } from "@/components/ui/field"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { TallyButton } from "@/components/ui/tally-button"
import { toast } from "@/components/ui/toast"
import { t, takenNicknameMessage } from "@/lib/i18n"
import {
  MEMBER_NAME_MAX,
  commitNames,
  hasNameSeparator,
  splitNameDraft,
} from "@/lib/member-names"
import { nameKey, type Lang } from "@/lib/types"
import { cn } from "cn"

export type BarkadaMemberInputHandle = {
  commitDraft: () => string[]
}

export function BarkadaMemberInput({
  ref,
  names,
  onChange,
  self,
  suggestions = [],
  inputId,
  lang,
  onDraftChange,
}: {
  ref?: React.Ref<BarkadaMemberInputHandle>
  names: string[]
  onChange: (names: string[]) => void
  self: { name: string; avatar?: string; label: string }
  suggestions?: string[]
  inputId: string
  lang: Lang
  onDraftChange?: (draft: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const namesRef = useRef(names)
  const draftRef = useRef("")
  const [draft, setDraft] = useState("")
  const [flash, setFlash] = useState<{ key: string; vsYou: boolean; tick: number } | null>(null)
  namesRef.current = names
  draftRef.current = draft

  useEffect(() => {
    if (!flash) return
    const id = window.setTimeout(() => setFlash(null), 420)
    return () => window.clearTimeout(id)
  }, [flash])

  function setDraftValue(value: string) {
    draftRef.current = value
    setDraft(value)
    onDraftChange?.(value)
  }

  function applyCommit(result: { names: string[]; flash: string | null; vsYou: boolean; added: number; skipped: string[] }) {
    namesRef.current = result.names
    onChange(result.names)
    if (result.flash) {
      setFlash((current) => ({
        key: nameKey(result.flash!),
        vsYou: result.vsYou,
        tick: (current?.tick ?? 0) + 1,
      }))
    }
    if (result.skipped.length) {
      toast.add({
        title: t(lang, "rosterAdded")
          .replace("{n}", String(result.added))
          .replace("{skipped}", result.skipped.join(", ")),
        timeout: 3200,
      })
    }
  }

  function ingest(raw: string, commitTrailing: boolean) {
    const { complete, rest } = splitNameDraft(raw, commitTrailing)
    if (!complete.length) {
      setDraftValue(commitTrailing ? "" : rest)
      return namesRef.current
    }
    const result = commitNames(self.name, namesRef.current, complete)
    applyCommit(result)
    setDraftValue(rest)
    return result.names
  }

  function commitDraft() {
    return ingest(draftRef.current, true)
  }

  useImperativeHandle(ref, () => ({ commitDraft }))

  const visibleSuggestions = suggestions.filter((name) => {
    const key = nameKey(name)
    if (!key || key === nameKey(self.name)) return false
    return !names.some((friend) => nameKey(friend) === key)
  })

  const flashedName = flash
    ? flash.vsYou
      ? self.name.trim() || flash.key
      : names.find((name) => nameKey(name) === flash.key) || flash.key
    : ""
  const flashMessage = flash ? takenNicknameMessage(lang, flashedName, flash.vsYou) : ""

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-1.5 rounded-xl bg-muted p-1.5 transition-colors",
            "focus-within:ring-3 focus-within:ring-ring/50"
          )}
          onClick={() => inputRef.current?.focus()}
        >
          {self.name.trim() ? (
            <span
              className={cn(
                "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-alert-success-border bg-alert-success px-2.5 py-1 text-sm font-semibold text-alert-success-foreground wrap-break-word",
                flash?.key === nameKey(self.name) && "chip-flash"
              )}
            >
              <span aria-hidden="true">{self.avatar || "😎"}</span>
              {self.name.trim()} · {self.label}
            </span>
          ) : null}
          {names.map((friend) => (
            <span
              key={friend}
              className={cn(
                "chip-enter inline-flex h-9 items-center gap-0.5 rounded-full bg-surface-neutral py-0 pr-0.5 pl-1.5 text-sm font-semibold text-text-heading",
                flash?.key === nameKey(friend) && "chip-flash"
              )}
            >
              <TallyAvatar name={friend} size="sm" stroke />
              {friend}
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full active:scale-[0.97]"
                aria-label={`${t(lang, "del")} ${friend}`}
                onClick={(event) => {
                  event.stopPropagation()
                  const next = namesRef.current.filter((name) => name !== friend)
                  namesRef.current = next
                  onChange(next)
                }}
              >
                <DesignIcon name="close" className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            id={inputId}
            className="h-9 min-w-18 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground"
            enterKeyHint="done"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            maxLength={MEMBER_NAME_MAX}
            value={draft}
            placeholder={names.length || self.name.trim() ? "" : t(lang, "obAddFriend")}
            aria-describedby={`${inputId}-tip`}
            onChange={(event) => {
              const value = event.target.value
              if (composing.current) {
                setDraftValue(value)
                return
              }
              if (hasNameSeparator(value)) ingest(value, false)
              else setDraftValue(value)
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text")
              if (!hasNameSeparator(text)) return
              event.preventDefault()
              ingest(`${draft}${text}`, true)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                if (!composing.current) ingest(draft, true)
                return
              }
              if (event.key === "Backspace" && !draft && namesRef.current.length) {
                event.preventDefault()
                const next = namesRef.current.slice(0, -1)
                namesRef.current = next
                onChange(next)
              }
            }}
            onBlur={() => {
              if (draft.trim()) ingest(draft, true)
            }}
            onCompositionStart={() => {
              composing.current = true
            }}
            onCompositionEnd={(event) => {
              composing.current = false
              const value = event.currentTarget.value
              if (hasNameSeparator(value)) ingest(value, false)
              else setDraftValue(value)
            }}
          />
        </div>
        <TallyButton
          type="button"
          variant="neutral"
          size="sm"
          className="h-11 shrink-0"
          onClick={() => {
            ingest(draft, true)
            inputRef.current?.focus()
          }}
        >
          {t(lang, "obAddChip")}
        </TallyButton>
      </div>
      <FieldDescription id={`${inputId}-tip`} className="inline-flex items-start gap-1.5">
        <LightbulbIcon className="mt-0.5 size-3.5 shrink-0" />
        <span>{t(lang, "rosterTip")}</span>
      </FieldDescription>
      <p className="sr-only" aria-live="polite">
        {flashMessage}
      </p>
      {visibleSuggestions.length ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t(lang, "recentBarkada")}>
          {visibleSuggestions.map((name) => (
            <SelectChip
              key={name}
              variant="name"
              text={name}
              onClick={() => {
                const result = commitNames(self.name, names, [name])
                applyCommit(result)
                inputRef.current?.focus()
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
