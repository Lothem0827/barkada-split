"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { CopyAction } from "@/components/barkada/copy-action"
import { QrScanView } from "@/components/barkada/qr-scan-view"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { estCalc, peso } from "@/lib/calc"
import { sanitizeGcash } from "@/lib/gcash"
import { toast } from "@/components/ui/toast"
import { t } from "@/lib/i18n"
import { joinPath, joinTargetFromInput } from "@/lib/join-code"
import { splitNameDraft } from "@/lib/member-names"
import { estMessage } from "@/lib/reminders"
import { useBarkada } from "@/lib/store"
import { activeMembers, type EstDraft } from "@/lib/types"

export function MemberSheet({
  open,
  memberId,
  onOpenChange,
}: {
  open: boolean
  memberId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { state, trip, addMember, editMember, saveProfile } = useBarkada()
  const { lang, as, profile, persona } = state
  const [name, setName] = useState("")
  const [gcash, setGcash] = useState("")
  const [error, setError] = useState("")
  const [lateComer, setLateComer] = useState(true)
  const hasGastos = !!trip && trip.expenses.length > 0

  useEffect(() => {
    if (!open) return
    const member = trip && memberId ? trip.members.find((item) => item.id === memberId) : null
    setName(member?.name ?? "")
    setGcash(member?.gcash ?? "")
    setError("")
    setLateComer(true)
  }, [open, memberId])

  function submit() {
    if (memberId) {
      const result = editMember(memberId, name, gcash)
      if (!result.ok) {
        setError(result.message)
        return
      }
      if (memberId === as) saveProfile({ ...profile, persona, gcash: sanitizeGcash(gcash) })
      toast.add({ title: result.message, timeout: 1800 })
      onOpenChange(false)
      return
    }
    const names = splitNameDraft(name, true).complete
    if (!names.length) {
      setError(t(lang, "needMemberName"))
      return
    }
    const late = lateComer && hasGastos
    const skipped: string[] = []
    let added = 0
    let lastError = ""
    for (const item of names) {
      const result = addMember(item, gcash, late)
      if (result.ok) added += 1
      else {
        skipped.push(item)
        lastError = result.message
      }
    }
    if (!added) {
      setError(lastError || t(lang, "needMemberName"))
      return
    }
    toast.add({
      title: skipped.length
        ? t(lang, "rosterAdded").replace("{n}", String(added)).replace("{skipped}", skipped.join(", "))
        : added === 1
          ? t(lang, "addedToBarkada").replace("{name}", names[0])
          : t(lang, "rosterAddedClean").replace("{n}", String(added)),
      timeout: 1800,
    })
    onOpenChange(false)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto h-fit">
        <DrawerHeader>
          <DrawerTitle>{memberId ? t(lang, "edit") : t(lang, "addMember")}</DrawerTitle>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3">
          <FieldGroup>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="f-mn">{t(lang, "addFriendName")}</FieldLabel>
              <Input
                id="f-mn"
                enterKeyHint="next"
                autoComplete="off"
                maxLength={memberId ? 24 : 80}
                value={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "f-mn-error" : undefined}
                onChange={(event) => {
                  setName(event.target.value)
                  if (error) setError("")
                }}
              />
              {error ? <FieldError id="f-mn-error">{error}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="f-mg">{t(lang, "friendGcash")}</FieldLabel>
              <Input
                id="f-mg"
                type="tel"
                inputMode="tel"
                enterKeyHint="done"
                autoComplete="off"
                className="font-mono"
                maxLength={16}
                value={gcash}
                placeholder="09XX XXX XXXX"
                onChange={(event) => setGcash(sanitizeGcash(event.target.value))}
              />
            </Field>
            {!memberId && hasGastos ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {lateComer ? t(lang, "lateComerFuture") : t(lang, "lateComerPast")}
                  </p>
                  {lateComer ? (
                    <p className="text-sm text-muted-foreground">{t(lang, "memberAddHintFuture")}</p>
                  ) : null}
                </div>
                <Switch checked={lateComer} onCheckedChange={setLateComer} />
              </div>
            ) : null}
          </FieldGroup>
        </div>
        <DrawerFooter>
          <Button className="w-full" size="lg" onClick={submit}>
            {memberId ? t(lang, "save") : t(lang, "addToRoster")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

export function JoinSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const { state } = useBarkada()
  const { lang } = state
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [mode, setMode] = useState<"code" | "scan">("code")

  function handleOpenChange(next: boolean) {
    if (!next) {
      setMode("code")
      setError("")
    }
    onOpenChange(next)
  }

  function joinWith(raw: string, from: "code" | "scan" = "code") {
    const target = joinTargetFromInput(raw)
    if (!target) {
      setError(t(lang, from === "scan" ? "joinScanInvalid" : "joinCodeNeed"))
      return false
    }
    setError("")
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15)
    handleOpenChange(false)
    router.push(joinPath(target.code, target.seat))
    return true
  }

  function go() {
    joinWith(code, "code")
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <DrawerTitle>
            {mode === "scan" ? t(lang, "joinScanTitle") : t(lang, "joinViaCode")}
          </DrawerTitle>
          <DrawerDescription>
            {mode === "scan" ? t(lang, "joinScanHint") : t(lang, "obJoinCodeHint")}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3">
          {mode === "scan" ? (
            <div className="flex flex-col gap-3">
              <QrScanView lang={lang} onScan={(raw) => joinWith(raw, "scan")} />
              {error ? <FieldError>{error}</FieldError> : null}
            </div>
          ) : (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="join-code">{t(lang, "joinCodeLabel")}</FieldLabel>
                <Input
                  id="join-code"
                  className="font-mono"
                  enterKeyHint="go"
                  autoComplete="off"
                  spellCheck={false}
                  value={code}
                  placeholder={t(lang, "joinCodePh")}
                  onChange={(event) => {
                    setCode(event.target.value)
                    setError("")
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      go()
                    }
                  }}
                />
              </Field>
              {error ? <FieldError>{error}</FieldError> : null}
            </FieldGroup>
          )}
        </div>
        <DrawerFooter>
          {mode === "scan" ? (
            <Button className="w-full"
              type="button"
              size="lg"
              variant="outline"
              onClick={() => {
                setError("")
                setMode("code")
              }}
            >
              {t(lang, "joinScanEnterCode")}
            </Button>
          ) : (
            <>
              <Button className="w-full" size="lg" onClick={go}>
                {t(lang, "obJoinIn")}
              </Button>
              <Button className="w-full"
                type="button"
                size="lg"
                variant="outline"
                onClick={() => {
                  setError("")
                  setMode("scan")
                }}
              >
                <DesignIcon name="qr" data-icon="inline-start" />
                {t(lang, "joinScanCta")}
              </Button>
            </>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

export function CopySheet({
  open,
  text,
  onOpenChange,
}: {
  open: boolean
  text: string
  onOpenChange: (open: boolean) => void
}) {
  const { state } = useBarkada()
  const { lang } = state

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <DrawerTitle>{t(lang, "copyManual")}</DrawerTitle>
          <DrawerDescription>{t(lang, "copyManualHint")}</DrawerDescription>
        </DrawerHeader>
        <div className="px-4 py-3">
          <Textarea
            autoFocus
            readOnly
            className="min-h-28 font-mono text-base break-all select-all"
            value={text}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
        <DrawerFooter>
          <Button className="w-full" size="lg" variant="outline" onClick={() => onOpenChange(false)}>
            {t(lang, "done")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

export function EstimatorSheet({
  open,
  onOpenChange,
  onCopy,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCopy: (text: string, label: string) => boolean | void | Promise<boolean | void>
}) {
  const { state, trip } = useBarkada()
  const { lang } = state
  const [draft, setDraft] = useState<EstDraft>({
    rows: [
      { name: lang === "tl" ? "Tutuluyan" : "Stay", price: "" },
      { name: "Gas & toll", price: "" },
      { name: lang === "tl" ? "Pagkain" : "Food", price: "" },
      { name: "Activities", price: "" },
    ],
    people: String(trip ? activeMembers(trip).length || 4 : 4),
    buffer: 10,
    round: 5000,
  })

  const calc = estCalc(draft)

  return (
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <DrawerTitle>{t(lang, "estimator")}</DrawerTitle>
          <DrawerDescription>{t(lang, "estHint")}</DrawerDescription>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3">
          {draft.rows.map((row, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_6.5rem_2.75rem] gap-2">
              <Input
                enterKeyHint="next"
                maxLength={60}
                value={row.name}
                onChange={(event) => {
                  const rows = draft.rows.slice()
                  rows[index] = { ...row, name: event.target.value }
                  setDraft({ ...draft, rows })
                }}
              />
              <Input
                type="text"
                inputMode="decimal"
                pattern="[0-9.]*"
                enterKeyHint="done"
                className="font-mono"
                value={row.price}
                placeholder="0.00"
                onChange={(event) => {
                  const rows = draft.rows.slice()
                  rows[index] = { ...row, price: event.target.value }
                  setDraft({ ...draft, rows })
                }}
              />
              <Button
                size="md"
                variant="outline"
                className="size-11 px-0"
                aria-label={t(lang, "del")}
                onClick={() => setDraft({ ...draft, rows: draft.rows.filter((_, i) => i !== index) })}
              >
                <DesignIcon name="close" />
              </Button>
            </div>
          ))}
          <Button
            size="md"
            variant="outline"
            onClick={() => setDraft({ ...draft, rows: [...draft.rows, { name: "", price: "" }] })}
          >
            <DesignIcon name="plus" data-icon="inline-start" />
            {t(lang, "estAdd")}
          </Button>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="f-people">{t(lang, "estPeople")}</FieldLabel>
              <Input
                id="f-people"
                type="text"
                inputMode="numeric"
                enterKeyHint="done"
                className="font-mono"
                value={draft.people}
                onChange={(event) => setDraft({ ...draft, people: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel>{t(lang, "estBuffer")}</FieldLabel>
              <ToggleGroup
                variant="outline"
                spacing={1}
                value={[String(draft.buffer)]}
                onValueChange={(next) => {
                  const picked = next[next.length - 1]
                  if (picked) setDraft({ ...draft, buffer: Number(picked) })
                }}
              >
                {[0, 10, 15, 20].map((value) => (
                  <ToggleGroupItem key={value} value={String(value)} className="min-h-[40px] px-3.5">
                    {value}%
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>
            <Field>
              <FieldLabel>{t(lang, "estRound")}</FieldLabel>
              <ToggleGroup
                variant="outline"
                spacing={1}
                value={[String(draft.round)]}
                onValueChange={(next) => {
                  const picked = next[next.length - 1]
                  if (picked) setDraft({ ...draft, round: Number(picked) })
                }}
              >
                <ToggleGroupItem value="100" className="min-h-[40px] px-3.5">
                  ₱1
                </ToggleGroupItem>
                <ToggleGroupItem value="5000" className="min-h-[40px] px-3.5">
                  ₱50
                </ToggleGroupItem>
                <ToggleGroupItem value="10000" className="min-h-[40px] px-3.5">
                  ₱100
                </ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </FieldGroup>
          <div className="rounded-xl bg-muted/50 p-3 text-sm">
            {!calc.total ? (
              <p className="text-muted-foreground">{t(lang, "estEmpty")}</p>
            ) : !calc.n ? (
              <p className="text-destructive">{t(lang, "estPeople")}</p>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{t(lang, "estTotal")}</span>
                  <span className="font-mono">{peso(calc.total)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>
                    {t(lang, "estBuffer")} ({draft.buffer}%)
                  </span>
                  <span className="font-mono">{peso(calc.buf)}</span>
                </div>
                <div className="flex justify-between gap-2 font-heading text-xl font-bold">
                  <span>{t(lang, "estPer")}</span>
                  <span className="font-mono">{peso(calc.per)}</span>
                </div>
                <p className="text-muted-foreground">
                  {t(lang, "estCollect")} {peso(calc.collect)} · {t(lang, "estExtra")} {peso(calc.extra)}
                </p>
              </div>
            )}
          </div>
        </div>
        <DrawerFooter>
          <CopyAction
            size="lg"
            className="w-full"
            disabled={!calc.total || !calc.n}
            copiedLabel={t(lang, "copyDone")}
            onCopy={() =>
              onCopy(
                estMessage(draft, calc, trip?.name || "our trip", trip?.gcash || "", "tl"),
                t(lang, "ambagCopied")
              )
            }
          >
            {t(lang, "estCopy")}
          </CopyAction>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
