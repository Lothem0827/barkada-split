"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { Fragment, useMemo, useRef, useState, type ChangeEvent } from "react"
import { CameraIcon } from "lucide-react"

import { ExpensePhotoEditor } from "@/components/barkada/expense-photo-editor"
import {
  ExpenseFormSection,
  ExpenseFormSectionHeader,
} from "@/components/barkada/expense-form-section"
import { MemberAvatarStack } from "@/components/barkada/member-avatar"
import { MemberChipRow } from "@/components/barkada/member-chip-row"
import { MemberAmountRow, MemberShareRow } from "@/components/barkada/member-share-row"
import { PayerChip } from "@/components/barkada/payer-chip"
import { SplitMethodChip } from "@/components/barkada/split-method-chip"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Toggle } from "@/components/ui/toggle"
import { draftToExpense, parsePeso, parsePercent, payersOf, peso, plain, sharesOf, totalOf } from "@/lib/calc"
import { avatarToneAt } from "@/lib/avatar-tones"
import { expenseEditAppliesDirectly } from "@/lib/expense-edit"
import { compressImagePair } from "@/lib/image-utils"
import { toast } from "@/components/ui/toast"
import { t, type CopyKey } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  EXPENSE_PHOTO_CAP,
  memberName,
  newItemDraft,
  photoDraftFields,
  photosOf,
  thumbnailOf,
  uid,
  type CustomKind,
  type ExpenseDraft,
  type ExpensePhoto,
  type Lang,
  type Trip,
} from "@/lib/types"
import { cn } from "cn"

const SPLIT_TABS: { id: "even" | "item" | "custom"; key: CopyKey }[] = [
  { id: "even", key: "even" },
  { id: "item", key: "item" },
  { id: "custom", key: "exacts" },
]

const EXACT_KINDS: { id: CustomKind; key: CopyKey }[] = [
  { id: "amount", key: "customAmounts" },
  { id: "percent", key: "customPercents" },
  { id: "share", key: "customShares" },
]

function uiMethod(method: ExpenseDraft["method"]): "even" | "item" | "custom" {
  return method === "item" || method === "custom" ? method : "even"
}

function touchSplit(draft: ExpenseDraft, next: Partial<ExpenseDraft>): ExpenseDraft {
  return { ...draft, ...next, keepLegacy: false }
}

function includePerson(draft: ExpenseDraft, id: string) {
  return draft.participants.includes(id) ? draft.participants : [...draft.participants, id]
}

export function ExpenseSheet({
  open,
  draft,
  onDraftChange,
  onOpenChange,
}: {
  open: boolean
  draft: ExpenseDraft | null
  onDraftChange: (draft: ExpenseDraft) => void
  onOpenChange: (open: boolean) => void
}) {
  const { state, trip, addExpense, editExpense } = useBarkada()
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoSelectedId, setPhotoSelectedId] = useState("")
  const [payerOpen, setPayerOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [multiPayers, setMultiPayers] = useState(false)
  const savingRef = useRef(false)
  const cameraPhotoRef = useRef<HTMLInputElement>(null)
  const galleryPhotoRef = useRef<HTMLInputElement>(null)

  function handleOpenChange(next: boolean) {
    if (!next) {
      savingRef.current = false
      setSaving(false)
      setPayerOpen(false)
      setSplitOpen(false)
      setMoreOpen(false)
      setMultiPayers(false)
      setPhotoSelectedId("")
      setError("")
    }
    onOpenChange(next)
  }

  const preview = useMemo(() => {
    if (!trip || !draft) return null
    const existing = draft.id ? trip.expenses.find((expense) => expense.id === draft.id) : undefined
    return draftToExpense(trip, draft, existing)
  }, [trip, draft])

  if (!trip || !draft) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto rounded-t-4xl border-0 bg-expense-sheet">
          <DrawerHeader className="text-center">
            <DrawerTitle>{t(state.lang, "add")}</DrawerTitle>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    )
  }

  const { lang } = state
  const liveTrip = trip
  const liveDraft = draft
  const roster = activeMembers(liveTrip)
  const treasurer = state.as === liveTrip.treasurer
  const existing = draft.id ? trip.expenses.find((expense) => expense.id === draft.id) : undefined
  const willPend = !(liveTrip.open || treasurer)
  const proposingEdit = !!(
    existing &&
    existing.status === "approved" &&
    !expenseEditAppliesDirectly(liveTrip, state.as, existing)
  )
  const saveLabel = draft.id
    ? proposingEdit
      ? t(lang, "proposeEdit")
      : t(lang, "save")
    : willPend
      ? t(lang, "submitApproval")
      : t(lang, "saveApprove")
  const pendingHint = proposingEdit
    ? existing?.addedBy === liveTrip.treasurer
      ? t(lang, "editNeedsApprovalTreas").replace("{name}", memberName(liveTrip, liveTrip.treasurer))
      : t(lang, "editNeedsApproval")
          .replace("{creator}", memberName(liveTrip, existing?.addedBy || ""))
          .replace("{treasurer}", memberName(liveTrip, liveTrip.treasurer))
    : willPend
      ? t(lang, "pendingTreas").replace("{name}", trip.members.find((m) => m.id === trip.treasurer)?.name ?? "")
      : ""
  const parsed = preview ?? draftToExpense(liveTrip, liveDraft, existing)
  const receiptCents = liveDraft.receipt.trim() ? parsePeso(liveDraft.receipt) : NaN
  const remainder = Number.isFinite(receiptCents) ? receiptCents - parsed.e.amount : 0
  const billTotal = parsed.e.amount > 0 ? totalOf(parsed.e) : 0
  const previewExpense = {
    ...parsed.e,
    id: "preview",
    addedBy: state.as,
    status: "approved" as const,
    ts: 0,
    at: existing?.at ?? 1,
  }
  const splitReady = parsed.errs.length === 0 && parsed.e.amount > 0
  const shares = splitReady ? sharesOf(trip, previewExpense) : {}
  const paidRows = splitReady ? payersOf(previewExpense) : []
  const shareMembers = trip.members.filter((member) => (shares[member.id] || 0) > 0)
  const sharePeople = trip.members.filter(
    (member) =>
      liveDraft.participants.includes(member.id) ||
      (shares[member.id] || 0) > 0 ||
      paidRows.some((row) => row.id === member.id)
  )
  const method = uiMethod(liveDraft.method)
  const payingShares = liveDraft.participants.map((id) => shares[id] || 0)
  const sharesMatch =
    splitReady &&
    payingShares.length > 0 &&
    payingShares.every((value) => value === payingShares[0] && value > 0)
  const showSplitBreak = splitReady && (!sharesMatch || method !== "even" || liveDraft.treats.length > 0)
  const payerOrder = [
    ...roster.filter((member) => member.id === state.as),
    ...roster.filter((member) => member.id !== state.as),
  ]
  const selectedPayer = roster.find((member) => member.id === draft.payer) ?? payerOrder[0]
  const toneFor = (id: string) =>
    avatarToneAt(Math.max(0, roster.findIndex((member) => member.id === id)))
  const selectedPayerTone = selectedPayer ? toneFor(selectedPayer.id) : avatarToneAt(0)
  const showMulti = multiPayers || liveDraft.payers.length > 1
  const assigned = liveDraft.payers.reduce((sum, row) => {
    const value = parsePeso(row.amount)
    return sum + (Number.isFinite(value) ? value : 0)
  }, 0)
  const payerDiff = billTotal - assigned
  const paidValue = paidSummary(lang, liveTrip, liveDraft, state.as)
  const splitValue = splitSummary(
    lang,
    method,
    liveDraft.participants.length,
    roster.length,
    sharesMatch,
    payingShares[0] || 0
  )
  const moreBits = moreSummary(lang, liveTrip, liveDraft)

  function patch(next: Partial<ExpenseDraft>) {
    onDraftChange({ ...liveDraft, ...next })
    setError("")
  }

  function patchSplit(next: Partial<ExpenseDraft>) {
    onDraftChange(touchSplit(liveDraft, next))
    setError("")
  }

  function save() {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    const result = liveDraft.id ? editExpense(liveDraft.id, liveDraft) : addExpense(liveDraft)
    if (!result.ok) {
      savingRef.current = false
      setSaving(false)
      setError(result.message)
      const code = draftToExpense(liveTrip, liveDraft, existing).errs[0] || ""
      if (code === "payer" || code === "payers" || code === "payers-sum") setPayerOpen(true)
      else if (code.startsWith("treat") || code === "discount") setMoreOpen(true)
      else if (code && code !== "title" && code !== "amount" && code !== "decimals" && code !== "too-big") {
        setSplitOpen(true)
      }
      return
    }
    toast.add({ title: result.message, timeout: 1800 })
    handleOpenChange(false)
  }

  async function pickPhotos(files: File[]) {
    if (!files.length) return
    const current = photosOf(liveDraft)
    const room = EXPENSE_PHOTO_CAP - current.length
    if (room <= 0) {
      toast.add({ title: t(lang, "photoLimit").replace("{n}", String(EXPENSE_PHOTO_CAP)), timeout: 1800 })
      return
    }
    setPhotoBusy(true)
    const next = current.slice()
    let failed = false
    try {
      for (const file of files.slice(0, room)) {
        try {
          const pair = await compressImagePair(file)
          next.push({ id: uid("p"), url: pair.url, thumbUrl: pair.thumbUrl, type: "memory" })
        } catch {
          failed = true
        }
      }
      if (next.length !== current.length) {
        patch(photoDraftFields({ photos: next, photoThumbId: liveDraft.photoThumbId || next[0]?.id }))
      }
      if (failed) toast.add({ title: t(lang, "photoFailed"), timeout: 1800 })
      else if (files.length > room) {
        toast.add({ title: t(lang, "photoLimit").replace("{n}", String(EXPENSE_PHOTO_CAP)), timeout: 1800 })
      }
    } finally {
      setPhotoBusy(false)
      setPhotoSelectedId("")
    }
  }

  function onPhotoInputChange(event: ChangeEvent<HTMLInputElement>) {
    void pickPhotos([...(event.target.files || [])])
    event.target.value = ""
  }

  function patchPhotos(photos: ExpensePhoto[], photoThumbId?: string) {
    if (!photos.length) {
      patch({ photos: [], photoThumbId: undefined, photoUrl: "", photoType: "memory" })
      return
    }
    patch(photoDraftFields({ photos, photoThumbId }))
  }

  function splitRemainder() {
    if (!(remainder > 0)) return
    patchSplit({
      items: [
        ...liveDraft.items,
        { name: t(lang, "sukli"), price: plain(remainder), eaters: liveDraft.participants.slice() },
      ],
    })
  }

  function toggleParticipant(id: string) {
    const on = liveDraft.participants.includes(id)
    patchSplit({
      participants: on ? liveDraft.participants.filter((item) => item !== id) : [...liveDraft.participants, id],
    })
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto rounded-t-4xl border-0 bg-expense-sheet [--drawer-bleed-background:var(--expense-sheet)]">
        <DrawerHeader className="text-center">
          <DrawerTitle>{draft.id ? t(lang, "edit") : t(lang, "add")}</DrawerTitle>
          {pendingHint ? <DrawerDescription>{pendingHint}</DrawerDescription> : null}
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3">
          {roster.length === 0 ? (
            <Alert>
              <AlertDescription>{t(lang, "needPeople")}</AlertDescription>
            </Alert>
          ) : (
            <>
              {draft.method !== "item" ? (
                <ExpenseFormSection padding="amount">
                  <div className="flex w-full flex-col items-center gap-2">
                    <Input
                      id="f-amt"
                      type="text"
                      inputMode="decimal"
                      pattern="[0-9.]*"
                      enterKeyHint="done"
                      aria-label={t(lang, "amount")}
                      value={draft.amount}
                      placeholder="0"
                      onChange={(event) => patch({ amount: event.target.value })}
                      className="h-auto border-0 bg-transparent px-0 text-center font-heading text-4xl leading-10 font-bold text-expense-amount shadow-none placeholder:text-expense-amount/40 focus-visible:ring-0"
                    />
                    <p className="text-base font-semibold text-muted-foreground">{t(lang, "amount")}</p>
                  </div>
                </ExpenseFormSection>
              ) : (
                <ExpenseFormSection padding="compact">
                  <p className="font-heading text-3xl font-bold text-expense-amount">{peso(parsed.e.amount)}</p>
                  <p className="text-base font-semibold text-muted-foreground">
                    {t(lang, "previewTotal")} {peso(billTotal)}
                    {parsed.e.sc ? ` (${t(lang, "inclSc")})` : ""}
                  </p>
                </ExpenseFormSection>
              )}

              <ExpenseFormSection>
                <Input
                  id="f-title"
                  enterKeyHint="next"
                  maxLength={80}
                  value={draft.title}
                  placeholder={t(lang, "title")}
                  aria-label={t(lang, "title")}
                  data-invalid={error && !draft.title.trim() ? true : undefined}
                  onChange={(event) => patch({ title: event.target.value })}
                  className="h-auto border-0 bg-transparent px-0 text-base font-semibold text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
                />
                {draft.title.length >= 64 ? (
                  <FieldDescription>
                    {t(lang, "charsLeft").replace("{n}", String(80 - draft.title.length))}
                  </FieldDescription>
                ) : null}
              </ExpenseFormSection>

              <ExpenseFormSection className={payerOpen ? undefined : "gap-0"}>
                <ExpenseFormSectionHeader
                  label={t(lang, "payer")}
                  expanded={payerOpen}
                  onToggle={() => setPayerOpen((open) => !open)}
                  selection={
                    liveDraft.payers.length > 1 ? (
                      <>
                        <MemberAvatarStack
                          members={liveDraft.payers.map((row) => ({
                            id: row.id,
                            name: memberName(liveTrip, row.id),
                            tone: toneFor(row.id),
                          }))}
                        />
                        <span className="sr-only">{paidValue}</span>
                      </>
                    ) : selectedPayer ? (
                      <PayerChip
                        name={selectedPayer.name}
                        tone={selectedPayerTone}
                        selected
                        label={selectedPayer.name}
                      />
                    ) : null
                  }
                />
                {payerOpen ? (
                  <div className="flex w-full flex-col gap-3">
                    <Field>
                      {showMulti ? (
                        <>
                          <div className="flex flex-col gap-2">
                            {payerOrder.map((member) => {
                              const index = draft.payers.findIndex((row) => row.id === member.id)
                              const on = index >= 0
                              const label =
                                member.id === state.as
                                  ? t(lang, "payerMe").replace("{name}", member.name)
                                  : member.name
                              return (
                                <MemberAmountRow
                                  key={member.id}
                                  name={label}
                                  tone={toneFor(member.id)}
                                  className="bg-transparent px-0 py-1"
                                  leading={
                                    <Checkbox
                                      checked={on}
                                      aria-label={label}
                                      className="size-5 data-checked:border-brand data-checked:bg-brand data-checked:text-brand-foreground [&_svg]:size-4"
                                      onCheckedChange={(checked) => {
                                        if (checked === true) {
                                          if (on) return
                                          patchSplit({
                                            payers: [...draft.payers, { id: member.id, amount: "" }],
                                          })
                                          return
                                        }
                                        if (draft.payers.length < 2) return
                                        const payers = draft.payers.filter((row) => row.id !== member.id)
                                        patchSplit({ payers, payer: payers[0]?.id || draft.payer })
                                      }}
                                    />
                                  }
                                  showInput={on}
                                  trailing={
                                    !on && billTotal > 0 && payerDiff > 0 ? (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        onClick={() =>
                                          patchSplit({
                                            payers: [
                                              ...draft.payers,
                                              { id: member.id, amount: plain(payerDiff) },
                                            ],
                                          })
                                        }
                                      >
                                        {t(lang, "assignLeftover")}
                                      </Button>
                                    ) : null
                                  }
                                  inputMode="decimal"
                                  value={on ? draft.payers[index].amount : ""}
                                  placeholder="0.00"
                                  aria-label={t(lang, "payerAmount")}
                                  onChange={(event) => {
                                    if (!on) return
                                    const payers = draft.payers.slice()
                                    payers[index] = { ...draft.payers[index], amount: event.target.value }
                                    patchSplit({ payers })
                                  }}
                                />
                              )
                            })}
                          </div>
                          {billTotal > 0 && payerDiff !== 0 ? (
                            <FieldDescription>
                              {payerDiff > 0
                                ? t(lang, "payerLeft").replace("{amt}", peso(payerDiff))
                                : t(lang, "payerOver").replace("{amt}", peso(-payerDiff))}
                            </FieldDescription>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain">
                            {payerOrder.map((member) => (
                              <PayerChip
                                key={member.id}
                                name={member.name}
                                tone={toneFor(member.id)}
                                selected={draft.payer === member.id}
                                label={
                                  member.id === state.as
                                    ? t(lang, "payerMe").replace("{name}", member.name)
                                    : member.name
                                }
                                onClick={() => {
                                  patch({
                                    payer: member.id,
                                    payers: [{ id: member.id, amount: "" }],
                                  })
                                  setMultiPayers(false)
                                  setPayerOpen(false)
                                }}
                              />
                            ))}
                          </div>
                          <Button type="button" size="touch" variant="outline" onClick={() => setMultiPayers(true)}>
                            {t(lang, "multiplePayers")}
                          </Button>
                        </>
                      )}
                    </Field>
                  </div>
                ) : null}
              </ExpenseFormSection>

              <ExpenseFormSection
                className={splitOpen || shareMembers.length > 0 || showSplitBreak ? "gap-4" : "gap-0"}
              >
                <ExpenseFormSectionHeader
                  label={t(lang, "split")}
                  expanded={splitOpen}
                  onToggle={() => setSplitOpen((open) => !open)}
                  selection={<SplitMethodChip label={splitValue} selected emphasis />}
                />
                {splitOpen ? (
                  <div className="flex w-full flex-col gap-3">
                    <div className="flex w-full items-center rounded-settle-tabs bg-card p-1">
                      {SPLIT_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            if (tab.id === method) return
                            patchSplit({ method: tab.id })
                          }}
                          className={cn(
                            "min-w-0 flex-1 rounded-header px-4 py-2.5 text-center text-base font-semibold whitespace-nowrap transition",
                            method === tab.id
                              ? "bg-foreground text-background"
                              : "bg-transparent text-muted-foreground"
                          )}
                        >
                          {t(lang, tab.key)}
                        </button>
                      ))}
                    </div>
                    {method === "even" ? (
                      <Field>
                        <div className="flex w-full flex-col gap-2">
                          {roster.map((member) => {
                            const on = draft.participants.includes(member.id)
                            const label =
                              member.id === state.as
                                ? t(lang, "payerMe").replace("{name}", member.name)
                                : member.name
                            return (
                              <MemberAmountRow
                                key={member.id}
                                name={label}
                                tone={toneFor(member.id)}
                                className="bg-transparent px-0 py-1"
                                leading={
                                  <Checkbox
                                    checked={on}
                                    aria-label={label}
                                    className="size-5 data-checked:border-brand data-checked:bg-brand data-checked:text-brand-foreground [&_svg]:size-4"
                                    onCheckedChange={() => toggleParticipant(member.id)}
                                  />
                                }
                                showInput={false}
                                trailing={
                                  <span className="shrink-0 font-heading text-base font-bold tabular-nums text-foreground">
                                    {on && splitReady ? peso(shares[member.id] || 0) : peso(0)}
                                  </span>
                                }
                              />
                            )
                          })}
                        </div>
                        <FieldDescription>
                          {t(lang, "splitBetween")}:{" "}
                          {draft.participants.length === roster.length
                            ? t(lang, "everyoneCount").replace("{n}", String(roster.length))
                            : String(draft.participants.length)}
                        </FieldDescription>
                        {draft.keepLegacy ? <FieldDescription>{t(lang, "legacySplit")}</FieldDescription> : null}
                      </Field>
                    ) : method === "item" ? (
                      <div className="flex w-full flex-col gap-3">
                        <FieldDescription>
                          {t(lang, "itemsHint")} · {peso(parsed.e.amount)}
                        </FieldDescription>
                        {draft.items.map((item, index) => {
                          const allOn =
                            roster.length > 0 &&
                            roster.every((member) => draft.participants.includes(member.id) && item.eaters.includes(member.id))
                          return (
                            <div key={index} className="flex flex-col gap-2 rounded-xl p-3">
                              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem_auto] gap-2">
                                <div className="min-w-0">
                                  <Input
                                    enterKeyHint="next"
                                    maxLength={60}
                                    className="min-w-0"
                                    value={item.name}
                                    placeholder={`${t(lang, "item")} ${index + 1}`}
                                    aria-label={`${t(lang, "item")} ${index + 1}`}
                                    onChange={(event) => {
                                      const items = draft.items.slice()
                                      items[index] = { ...item, name: event.target.value }
                                      patchSplit({ items })
                                    }}
                                  />
                                  {item.name.length >= 48 ? (
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {t(lang, "charsLeft").replace("{n}", String(60 - item.name.length))}
                                    </p>
                                  ) : null}
                                </div>
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  pattern="[0-9.]*"
                                  enterKeyHint="done"
                                  className="w-28 font-mono"
                                  value={item.price}
                                  placeholder="0.00"
                                  aria-label={`${t(lang, "amount")} ${index + 1}`}
                                  onChange={(event) => {
                                    const items = draft.items.slice()
                                    items[index] = { ...item, price: event.target.value }
                                    patchSplit({ items })
                                  }}
                                />
                                <Button
                                  size="icon"
                                  variant="outline"
                                  className="size-11"
                                  aria-label={t(lang, "del")}
                                  onClick={() => patchSplit({ items: draft.items.filter((_, i) => i !== index) })}
                                >
                                  <DesignIcon name="close" />
                                </Button>
                              </div>
                              <MemberChipRow
                                className="mx-0 px-0"
                                members={roster}
                                selected={item.eaters.filter((id) => draft.participants.includes(id))}
                                onToggle={(id) => {
                                  const showing = item.eaters.includes(id) && draft.participants.includes(id)
                                  const items = draft.items.slice()
                                  const eaters = showing
                                    ? item.eaters.filter((eater) => eater !== id)
                                    : item.eaters.includes(id)
                                      ? item.eaters
                                      : item.eaters.concat(id)
                                  items[index] = { ...item, eaters }
                                  patchSplit({
                                    items,
                                    participants: showing ? draft.participants : includePerson(draft, id),
                                  })
                                }}
                              />
                              <div className="flex gap-2">
                                <Toggle
                                  variant="outline"
                                  className="min-h-10 px-3.5"
                                  pressed={allOn}
                                  onPressedChange={() => {
                                    const items = draft.items.slice()
                                    items[index] = {
                                      ...item,
                                      eaters: allOn ? [] : roster.map((member) => member.id),
                                    }
                                    patchSplit({
                                      items,
                                      participants: allOn ? draft.participants : roster.map((member) => member.id),
                                    })
                                  }}
                                >
                                  {allOn ? t(lang, "clear") : t(lang, "all")}
                                </Toggle>
                              </div>
                            </div>
                          )
                        })}
                        <Button
                          size="touch"
                          variant="outline"
                          onClick={() => patchSplit({ items: [...draft.items, newItemDraft(trip, draft.participants)] })}
                        >
                          <DesignIcon name="plus" data-icon="inline-start" />
                          {t(lang, "addItem")}
                        </Button>
                        <Field>
                          <FieldLabel htmlFor="f-rcpt">{t(lang, "receipt")}</FieldLabel>
                          <Input
                            id="f-rcpt"
                            type="text"
                            inputMode="decimal"
                            pattern="[0-9.]*"
                            enterKeyHint="done"
                            className="font-mono"
                            value={draft.receipt}
                            onChange={(event) => patch({ receipt: event.target.value })}
                          />
                          <FieldDescription>{t(lang, "receiptHint")}</FieldDescription>
                        </Field>
                        {draft.receipt.trim() ? (
                          !Number.isFinite(receiptCents) || !(receiptCents > 0) ? (
                            <Alert>
                              <AlertDescription>{t(lang, "sukliBad")}</AlertDescription>
                            </Alert>
                          ) : remainder > 0 ? (
                            <Alert>
                              <AlertTitle>
                                {t(lang, "sukli")}: {peso(remainder)}
                              </AlertTitle>
                              <AlertAction>
                                <Button variant="outline" size="touch" onClick={splitRemainder}>
                                  {t(lang, "splitRest")}
                                </Button>
                              </AlertAction>
                            </Alert>
                          ) : remainder < 0 ? (
                            <Alert variant="destructive">
                              <AlertDescription>
                                {t(lang, "sukliOver")} {peso(-remainder)}
                              </AlertDescription>
                            </Alert>
                          ) : (
                            <Alert>
                              <AlertDescription>{t(lang, "sukliOk")}</AlertDescription>
                            </Alert>
                          )
                        ) : null}
                      </div>
                    ) : (
                      <Field>
                        <div className="flex w-full flex-col gap-2">
                          {roster.map((member) => (
                            <MemberAmountRow
                              key={member.id}
                              name={member.name}
                              tone={toneFor(member.id)}
                              className="bg-transparent px-0 py-1"
                              inputMode="decimal"
                              value={draft.custom[member.id] ?? ""}
                              placeholder={draft.customKind === "percent" ? "0" : "0.00"}
                              aria-label={member.name}
                              onChange={(event) =>
                                patchSplit({
                                  participants: includePerson(draft, member.id),
                                  custom: { ...draft.custom, [member.id]: event.target.value },
                                })
                              }
                              trailing={
                                <Select
                                  value={draft.customKind}
                                  onValueChange={(next) => {
                                    if (next !== "amount" && next !== "percent" && next !== "share") return
                                    if (next === draft.customKind) return
                                    patchSplit({ customKind: next, custom: {} })
                                  }}
                                >
                                  <SelectTrigger
                                    aria-label={t(lang, "exacts")}
                                    className="h-11 rounded-xl border-0 bg-muted px-2.5 text-base font-semibold shadow-none data-[size=default]:h-11"
                                  >
                                    <SelectValue>
                                      {draft.customKind === "amount"
                                        ? "₱"
                                        : draft.customKind === "percent"
                                          ? "%"
                                          : t(lang, "customShares")}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent align="end">
                                    {EXACT_KINDS.map((kind) => (
                                      <SelectItem key={kind.id} value={kind.id}>
                                        {t(lang, kind.key)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              }
                            />
                          ))}
                        </div>
                        <FieldDescription>{t(lang, "beforeSc")}</FieldDescription>
                        {draft.customKind === "amount" ? (
                          <Button
                            type="button"
                            size="touch"
                            variant="outline"
                            onClick={() => {
                              const bill = parsePeso(draft.amount)
                              if (!(bill > 0)) return
                              const filled = draft.participants.filter((id) => (draft.custom[id] || "").trim())
                              const blank = draft.participants.filter((id) => !(draft.custom[id] || "").trim())
                              if (!blank.length) return
                              const used = filled.reduce((sum, id) => sum + (parsePeso(draft.custom[id]) || 0), 0)
                              const left = bill - used
                              if (!(left > 0)) return
                              const each = Math.floor(left / blank.length)
                              let rest = left - each * blank.length
                              const custom = { ...draft.custom }
                              blank.forEach((id) => {
                                const value = each + (rest > 0 ? 1 : 0)
                                if (rest > 0) rest -= 1
                                custom[id] = plain(value)
                              })
                              patchSplit({ custom })
                            }}
                          >
                            {t(lang, "splitRestEqual")}
                          </Button>
                        ) : null}
                        {draft.customKind === "amount" || draft.customKind === "percent" ? (
                          <FieldDescription>
                            {(() => {
                              const bill = draft.customKind === "percent" ? 10000 : parsePeso(draft.amount)
                              const sum = draft.participants.reduce((total, id) => {
                                const raw = draft.custom[id] || ""
                                const value = draft.customKind === "percent" ? parsePercent(raw) : parsePeso(raw)
                                return total + (Number.isFinite(value) ? value : 0)
                              }, 0)
                              if (!Number.isFinite(bill)) return ""
                              const diff = bill - sum
                              if (draft.customKind === "percent") {
                                return diff === 0
                                  ? "100%"
                                  : diff > 0
                                    ? `${(diff / 100).toFixed(2)}% left`
                                    : `${(-diff / 100).toFixed(2)}% over`
                              }
                              return diff === 0
                                ? peso(0)
                                : diff > 0
                                  ? t(lang, "customLeft").replace("{amt}", peso(diff))
                                  : t(lang, "customOver").replace("{amt}", peso(-diff))
                            })()}
                          </FieldDescription>
                        ) : null}
                      </Field>
                    )}
                    {showSplitBreak ? (
                      <ShareBreak lang={lang} trip={trip} members={sharePeople} shares={shares} paidRows={paidRows} />
                    ) : null}
                  </div>
                ) : shareMembers.length > 0 ? (
                  <div className="flex flex-col gap-4 rounded-3xl bg-muted p-6">
                    {shareMembers.map((member, index) => (
                      <Fragment key={member.id}>
                        {index > 0 ? <div className="border-t border-border" /> : null}
                        <MemberShareRow
                          name={member.name}
                          tone={toneFor(member.id)}
                          amountLabel={peso(shares[member.id] || 0)}
                        />
                      </Fragment>
                    ))}
                  </div>
                ) : null}
                {!splitOpen && showSplitBreak ? (
                  <ShareBreak lang={lang} trip={trip} members={sharePeople} shares={shares} paidRows={paidRows} />
                ) : null}
              </ExpenseFormSection>

              <ExpenseFormSection className={moreOpen ? undefined : "gap-0"}>
                <ExpenseFormSectionHeader
                  label={t(lang, "moreOptions")}
                  expanded={moreOpen}
                  onToggle={() => setMoreOpen((open) => !open)}
                  selection={moreBits ? <span className="max-w-40 truncate text-sm text-muted-foreground">{moreBits}</span> : null}
                />
                {moreOpen ? (
                  <div className="flex w-full flex-col gap-3">
                    <Field>
                      <FieldLabel>{t(lang, "treatSomeone")}</FieldLabel>
                      <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain">
                        {roster.map((member) => {
                          const on = draft.treats.some((treat) => treat.id === member.id)
                          return (
                            <PayerChip
                              key={member.id}
                              name={member.name}
                              tone={toneFor(member.id)}
                              selected={on}
                              onClick={() => {
                                patchSplit({
                                  participants: includePerson(draft, member.id),
                                  treats: on
                                    ? draft.treats.filter((treat) => treat.id !== member.id)
                                    : [...draft.treats, { id: member.id, sponsors: [], amount: "" }],
                                })
                              }}
                            />
                          )
                        })}
                      </div>
                      {draft.treats.map((treat, index) => (
                        <div key={treat.id} className="flex flex-col gap-2 rounded-xl p-3">
                          <p className="text-sm font-medium">{memberName(trip, treat.id)}</p>
                          <FieldLabel>{t(lang, "treatSponsors")}</FieldLabel>
                          <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain">
                            {roster
                              .filter((member) => member.id !== treat.id)
                              .map((member) => {
                                const selectedSponsors = treat.sponsors.length
                                  ? treat.sponsors
                                  : draft.participants.filter(
                                      (id) => id !== treat.id && !draft.treats.some((row) => row.id === id)
                                    )
                                return (
                                  <PayerChip
                                    key={member.id}
                                    name={member.name}
                                    tone={toneFor(member.id)}
                                    selected={selectedSponsors.includes(member.id)}
                                    onClick={() => {
                                      const current = treat.sponsors.length
                                        ? treat.sponsors
                                        : draft.participants.filter(
                                            (item) =>
                                              item !== treat.id && !draft.treats.some((row) => row.id === item)
                                          )
                                      const sponsors = current.includes(member.id)
                                        ? current.filter((item) => item !== member.id)
                                        : [...current, member.id]
                                      const treats = draft.treats.slice()
                                      treats[index] = { ...treat, sponsors }
                                      patchSplit({ participants: includePerson(draft, member.id), treats })
                                    }}
                                  />
                                )
                              })}
                          </div>
                          <Input
                            className="font-mono"
                            inputMode="decimal"
                            value={treat.amount}
                            placeholder={t(lang, "treatAmount")}
                            onChange={(event) => {
                              const treats = draft.treats.slice()
                              treats[index] = { ...treat, amount: event.target.value }
                              patchSplit({ treats })
                            }}
                          />
                        </div>
                      ))}
                    </Field>
                    <Field>
                      <FieldLabel>{t(lang, "discountPerson")}</FieldLabel>
                      <div className="flex flex-col gap-2">
                        {roster.map((member) => (
                          <MemberAmountRow
                            key={member.id}
                            name={member.name}
                            tone={toneFor(member.id)}
                            className="bg-transparent px-0 py-1"
                            inputMode="decimal"
                            value={draft.discounts[member.id] ?? ""}
                            placeholder="0.00"
                            aria-label={member.name}
                            onChange={(event) =>
                              patchSplit({
                                participants: event.target.value.trim()
                                  ? includePerson(draft, member.id)
                                  : draft.participants,
                                discounts: { ...draft.discounts, [member.id]: event.target.value },
                              })
                            }
                          />
                        ))}
                      </div>
                    </Field>
                    <Field orientation="horizontal">
                      <Switch id="d-sc" checked={draft.sc} onCheckedChange={(checked) => patch({ sc: !!checked })} />
                      <FieldLabel htmlFor="d-sc">{t(lang, "sc")}</FieldLabel>
                    </Field>
                  </div>
                ) : null}
              </ExpenseFormSection>

              <input
                ref={cameraPhotoRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={onPhotoInputChange}
              />
              <input
                ref={galleryPhotoRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={onPhotoInputChange}
              />
              {photosOf(draft).length ? (
                <ExpensePhotoEditor
                  lang={lang}
                  photos={photosOf(draft)}
                  thumbId={thumbnailOf(draft)?.id}
                  selectedId={photoSelectedId}
                  busy={photoBusy}
                  onSelect={setPhotoSelectedId}
                  onChangeType={(id, type) =>
                    patchPhotos(
                      photosOf(draft).map((photo) => (photo.id === id ? { ...photo, type } : photo)),
                      draft.photoThumbId
                    )
                  }
                  onSetThumb={(id) => patchPhotos(photosOf(draft), id)}
                  onRemove={(id) => {
                    const next = photosOf(draft).filter((photo) => photo.id !== id)
                    const thumbId = draft.photoThumbId === id ? next[0]?.id : draft.photoThumbId
                    patchPhotos(next, thumbId)
                    setPhotoSelectedId(thumbId || next[0]?.id || "")
                  }}
                  onTakePhoto={() => cameraPhotoRef.current?.click()}
                  onUpload={() => galleryPhotoRef.current?.click()}
                />
              ) : (
                <ExpenseFormSection padding="compact" className="gap-3">
                  <p className="inline-flex items-center justify-center gap-2 text-base font-semibold text-foreground">
                    <DesignIcon name="image" className="size-5" aria-hidden />
                    {t(lang, "addPhoto")}
                  </p>
                  <div className="flex w-full flex-col gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="touch"
                      className="w-full"
                      disabled={photoBusy}
                      onClick={() => cameraPhotoRef.current?.click()}
                    >
                      <CameraIcon data-icon="inline-start" />
                      {t(lang, "takePhoto")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="touch"
                      className="w-full"
                      disabled={photoBusy}
                      onClick={() => galleryPhotoRef.current?.click()}
                    >
                      <DesignIcon name="image" data-icon="inline-start" />
                      {t(lang, "uploadPhoto")}
                    </Button>
                  </div>
                </ExpenseFormSection>
              )}

              {draft.id ? (
                <ExpenseFormSection>
                  <FieldLabel htmlFor="f-note" className="text-base font-semibold text-muted-foreground">
                    {t(lang, "audit")}
                  </FieldLabel>
                  <Input
                    id="f-note"
                    enterKeyHint="done"
                    maxLength={140}
                    value={draft.note}
                    onChange={(event) => patch({ note: event.target.value })}
                    className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                  />
                </ExpenseFormSection>
              ) : null}

              {error ? <FieldError className="px-2">{error}</FieldError> : null}
            </>
          )}
        </div>
        {roster.length ? (
          <DrawerFooter className="items-center border-0 bg-transparent px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] backdrop-blur-none">
            <Button
              variant="brand"
              size="dock"
              disabled={saving}
              onClick={save}
              className="w-auto flex-none shadow-expense-cta"
            >
              <DesignIcon name="expenses" data-icon="inline-start" />
              {saveLabel}
            </Button>
          </DrawerFooter>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}

function paidSummary(lang: Lang, trip: Trip, draft: ExpenseDraft, as: string) {
  if (draft.payers.length > 1) return draft.payers.map((row) => memberName(trip, row.id)).join(", ")
  if (draft.payer === as) return t(lang, "paidByYou")
  return memberName(trip, draft.payer)
}

function splitSummary(
  lang: Lang,
  method: "even" | "item" | "custom",
  people: number,
  total: number,
  sharesMatch: boolean,
  each: number
) {
  if (method === "item") return t(lang, "splitItemPeople").replace("{n}", String(people))
  if (method === "custom") return t(lang, "splitCustomSome").replace("{n}", String(people)).replace("{total}", String(total))
  if (sharesMatch && people === total) {
    return t(lang, "splitEvenAll").replace("{n}", String(people)).replace("{amt}", peso(each))
  }
  if (sharesMatch && people > 0) {
    return `${t(lang, "splitEvenSome").replace("{n}", String(people)).replace("{total}", String(total))} · ${t(lang, "splitEach").replace("{amt}", peso(each))}`
  }
  if (people === total) return t(lang, "splitEvenAllOnly").replace("{n}", String(people))
  return t(lang, "splitEvenSome").replace("{n}", String(people)).replace("{total}", String(total))
}

function moreSummary(lang: Lang, trip: Trip, draft: ExpenseDraft) {
  const bits: string[] = []
  if (draft.treats.length) {
    bits.push(t(lang, "treatForNames").replace("{names}", draft.treats.map((treat) => memberName(trip, treat.id)).join(", ")))
  }
  if (Object.values(draft.discounts).some((value) => value.trim())) bits.push(t(lang, "discountOn"))
  if (draft.sc) bits.push(t(lang, "sc"))
  if (photosOf(draft).length) bits.push(t(lang, "photoOn"))
  return bits.join(" · ")
}

function ShareBreak({
  lang,
  trip,
  members,
  shares,
  paidRows,
}: {
  lang: Lang
  trip: Trip
  members: { id: string; name: string }[]
  shares: Record<string, number>
  paidRows: { id: string; amount: number }[]
}) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-sm font-medium text-muted-foreground">{t(lang, "splitBreak")}</p>
      {members.map((member) => {
        const paid = paidRows.find((row) => row.id === member.id)?.amount || 0
        const share = shares[member.id] || 0
        return (
          <div key={member.id} className="min-w-0">
            <div className="truncate font-medium">{member.name}</div>
            <div className="font-mono text-xs tabular-nums wrap-break-word">
              {t(lang, "paidShareNet")
                .replace("{paid}", peso(paid))
                .replace("{share}", peso(share))
                .replace("{net}", peso(paid - share))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
