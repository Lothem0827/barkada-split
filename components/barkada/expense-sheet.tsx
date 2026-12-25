"use client"

import { useMemo, useRef, useState } from "react"

import { MemberChipRow } from "@/components/barkada/member-chip-row"
import { DesignIcon } from "@/components/design-system/icons"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AmountCard } from "@/components/ui/amount-card"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { ExpenseField } from "@/components/ui/expense-field"
import { Header } from "@/components/ui/header"
import { IconButton } from "@/components/ui/icon-button"
import { Input } from "@/components/ui/input"
import { MemberAmountRow } from "@/components/ui/member-amount-row"
import { SelectChip } from "@/components/ui/select-chip"
import { Switch } from "@/components/ui/switch"
import { TallyButton } from "@/components/ui/tally-button"
import { toast } from "@/components/ui/toast"
import { FieldError } from "@/components/ui/field"
import { draftToExpense, parsePeso, parsePercent, payersOf, peso, plain, sharesOf, totalOf } from "@/lib/calc"
import { compressImage } from "@/lib/image-utils"
import { t, type CopyKey } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  memberName,
  newItemDraft,
  type ExpenseDraft,
  type Lang,
  type Trip,
} from "@/lib/types"

function uiMethod(method: ExpenseDraft["method"]): "even" | "item" | "custom" {
  return method === "item" || method === "custom" ? method : "even"
}

function touchSplit(draft: ExpenseDraft, next: Partial<ExpenseDraft>): ExpenseDraft {
  return { ...draft, ...next, keepLegacy: false }
}

function includePerson(draft: ExpenseDraft, id: string) {
  return draft.participants.includes(id) ? draft.participants : [...draft.participants, id]
}

function amountLabel(draft: ExpenseDraft, itemCents: number) {
  if (draft.method === "item" && itemCents > 0) return peso(itemCents)
  const cents = parsePeso(draft.amount)
  return Number.isFinite(cents) && cents > 0 ? peso(cents) : peso(0)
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
  const [step, setStep] = useState<"amount" | "details">(draft?.id ? "details" : "amount")
  const [sheet, setSheet] = useState<"title" | "payer" | "split" | "more" | "photo" | "item" | null>(null)
  const [multiPayers, setMultiPayers] = useState(false)
  const savingRef = useRef(false)
  const photoRef = useRef<HTMLInputElement>(null)

  function handleOpenChange(next: boolean) {
    if (!next) {
      savingRef.current = false
      setSaving(false)
      setSheet(null)
      setMultiPayers(false)
      setError("")
    }
    onOpenChange(next)
  }

  const preview = useMemo(() => {
    if (!trip || !draft) return null
    const existing = draft.id ? trip.expenses.find((expense) => expense.id === draft.id) : undefined
    return draftToExpense(trip, draft, existing)
  }, [trip, draft])

  if (!open) return null
  if (!trip || !draft) return null

  const { lang } = state
  const liveTrip = trip
  const liveDraft = draft
  const roster = activeMembers(liveTrip)
  const treasurer = state.as === liveTrip.treasurer
  const willPend = !(liveTrip.open || treasurer)
  const existing = draft.id ? trip.expenses.find((expense) => expense.id === draft.id) : undefined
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
  const method = uiMethod(liveDraft.method)
  const payerOrder = [
    ...roster.filter((member) => member.id === state.as),
    ...roster.filter((member) => member.id !== state.as),
  ]
  const selectedPayer = roster.find((member) => member.id === draft.payer) ?? payerOrder[0]
  const showMulti = multiPayers || liveDraft.payers.length > 1
  const assigned = liveDraft.payers.reduce((sum, row) => {
    const value = parsePeso(row.amount)
    return sum + (Number.isFinite(value) ? value : 0)
  }, 0)
  const payerDiff = billTotal - assigned
  const paidValue = paidSummary(lang, liveTrip, liveDraft, state.as)
  const splitValue = splitSummary(lang, method, liveDraft.customKind)
  const amountCents = liveDraft.method === "item" ? parsed.e.amount : parsePeso(liveDraft.amount)
  const canContinue = liveDraft.method === "item" || (Number.isFinite(amountCents) && amountCents > 0)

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
      if (code === "payer" || code === "payers" || code === "payers-sum") setSheet("payer")
      else if (code.startsWith("treat") || code === "discount") setSheet("more")
      else if (code && code !== "title" && code !== "amount" && code !== "decimals" && code !== "too-big") {
        setSheet(liveDraft.method === "item" ? "item" : "split")
      } else if (code === "title") setSheet("title")
      else if (code === "amount" || code === "decimals" || code === "too-big") setStep("amount")
      return
    }
    toast.add({ title: result.message, timeout: 1800 })
    handleOpenChange(false)
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setPhotoBusy(true)
    try {
      patch({ photoUrl: await compressImage(file), photoType: liveDraft.photoType || "memory" })
    } catch {
      toast.add({ title: t(lang, "photoFailed"), timeout: 1800 })
    } finally {
      setPhotoBusy(false)
    }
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

  function goBack() {
    if (step === "details" && !liveDraft.id) {
      setStep("amount")
      return
    }
    handleOpenChange(false)
  }

  const amountInput = (
    <label className="flex items-baseline justify-center gap-1">
      <span aria-hidden>₱</span>
      <input
        id="f-amt"
        type="text"
        inputMode="decimal"
        pattern="[0-9.]*"
        enterKeyHint="done"
        aria-label={t(lang, "amount")}
        value={liveDraft.amount}
        placeholder="0"
        autoFocus={step === "amount"}
        onChange={(event) => patch({ amount: event.target.value })}
        className="w-36 bg-transparent text-left font-sans text-5xl leading-none font-semibold tracking-tight text-brand-strong outline-none placeholder:text-brand-strong/40"
      />
    </label>
  )

  return (
    <div className="fixed inset-0 z-40 flex min-h-dvh flex-col bg-surface">
      <Header
        title={liveDraft.id ? t(lang, "edit") : t(lang, "addExpenseTitle")}
        left={<IconButton icon="back" onClick={goBack} />}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-28">
        {roster.length === 0 ? (
          <Alert>
            <AlertDescription>{t(lang, "needPeople")}</AlertDescription>
          </Alert>
        ) : step === "amount" ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-8 py-8">
            <AmountCard
              showPhoto={false}
              amount={amountInput}
              label={t(lang, "amount")}
            />
            <TallyButton
              variant="primary"
              size="lg"
              icon={null}
              disabled={!canContinue}
              onClick={() => setStep("details")}
            >
              {t(lang, "continueAmount")}
            </TallyButton>
          </div>
        ) : (
          <div className="flex flex-col gap-6 py-4">
            <AmountCard
              amount={
                <button type="button" onClick={() => setStep("amount")} className="outline-none">
                  {amountLabel(liveDraft, parsed.e.amount)}
                </button>
              }
              label={t(lang, "amount")}
              src={liveDraft.photoUrl || undefined}
              onPhoto={() => setSheet("photo")}
              photoLabel={t(lang, "addPhotoTitle")}
            />
            <div className="flex flex-col gap-2">
              <ExpenseField
                icon="expenses"
                label={liveDraft.title.trim() || t(lang, "addDescription")}
                trailing={
                  liveDraft.title.trim() ? (
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={t(lang, "clear")}
                      className="inline-flex size-8 items-center justify-center"
                      onClick={(event) => {
                        event.stopPropagation()
                        patch({ title: "" })
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          event.stopPropagation()
                          patch({ title: "" })
                        }
                      }}
                    >
                      <DesignIcon name="close" aria-hidden className="size-4 text-icon-sub" />
                    </span>
                  ) : undefined
                }
                onClick={() => setSheet("title")}
              />
              <ExpenseField
                icon="friends"
                label={t(lang, "payer")}
                value={
                  selectedPayer ? (
                    <span className="inline-flex items-center rounded-full border border-alert-success-border bg-alert-success px-3 py-1 font-sans text-sm font-medium text-alert-success-foreground">
                      {showMulti ? paidValue : selectedPayer.name}
                    </span>
                  ) : undefined
                }
                onClick={() => setSheet("payer")}
              />
              <ExpenseField
                icon="settlement"
                label={t(lang, "split")}
                value={
                  <span className="inline-flex items-center rounded-full border border-alert-success-border bg-alert-success px-3 py-1 font-sans text-sm font-medium text-alert-success-foreground">
                    {splitValue}
                  </span>
                }
                onClick={() => setSheet(method === "item" ? "item" : "split")}
              />
              <ExpenseField
                icon="moreExpenseActions"
                label={t(lang, "moreOptions")}
                onClick={() => setSheet("more")}
              />
            </div>
            {willPend ? (
              <p className="px-2 text-center font-sans text-sm text-text-subtitle">
                {t(lang, "pendingTreas").replace(
                  "{name}",
                  trip.members.find((m) => m.id === trip.treasurer)?.name ?? ""
                )}
              </p>
            ) : null}
            {error ? <FieldError className="px-2">{error}</FieldError> : null}
          </div>
        )}
      </div>

      {step === "details" && roster.length ? (
        <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <TallyButton
            variant="primary"
            size="lg"
            icon={<DesignIcon name="save" />}
            disabled={saving}
            className="w-full max-w-sm"
            onClick={save}
          >
            {liveDraft.id ? t(lang, "save") : willPend ? t(lang, "submitApproval") : t(lang, "saveApprove")}
          </TallyButton>
        </div>
      ) : null}

      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(event) => {
          void pickPhoto(event.target.files?.[0])
          event.target.value = ""
        }}
      />

      <Drawer open={sheet === "title"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "addDescription")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-4 px-4 pb-6">
            <Input
              id="f-title"
              maxLength={80}
              value={liveDraft.title}
              placeholder={t(lang, "title")}
              aria-label={t(lang, "title")}
              onChange={(event) => patch({ title: event.target.value })}
            />
            <TallyButton variant="primary" size="lg" icon={null} onClick={() => setSheet(null)}>
              {t(lang, "done")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={sheet === "payer"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "payer")}</DrawerTitle>
            <p className="font-sans text-base text-text-subtitle">{t(lang, "whoFrontedHint")}</p>
          </DrawerHeader>
          <div className="flex max-h-[60dvh] flex-col gap-2 overflow-y-auto px-4 pb-6">
            {payerOrder.map((member) => {
              const selected = showMulti
                ? liveDraft.payers.some((row) => row.id === member.id)
                : liveDraft.payer === member.id
              const paid = shares[member.id]
              const row = liveDraft.payers.find((item) => item.id === member.id)
              return (
                <button
                  key={member.id}
                  type="button"
                  className="w-full text-left"
                  onClick={() => {
                    if (showMulti) {
                      const on = liveDraft.payers.some((item) => item.id === member.id)
                      if (on) {
                        if (liveDraft.payers.length < 2) return
                        const payers = liveDraft.payers.filter((item) => item.id !== member.id)
                        patchSplit({ payers, payer: payers[0]?.id || liveDraft.payer })
                        return
                      }
                      patchSplit({ payers: [...liveDraft.payers, { id: member.id, amount: "" }] })
                      return
                    }
                    patch({ payer: member.id, payers: [{ id: member.id, amount: "" }] })
                  }}
                >
                  <MemberAmountRow
                    name={member.id === state.as ? t(lang, "payerMe").replace("{name}", member.name) : member.name}
                    selected={selected}
                    value={
                      showMulti && selected ? (
                        <Input
                          className="w-28 font-mono"
                          inputMode="decimal"
                          value={row?.amount ?? ""}
                          placeholder="0.00"
                          aria-label={t(lang, "payerAmount")}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) => {
                            const payers = liveDraft.payers.map((item) =>
                              item.id === member.id ? { ...item, amount: event.target.value } : item
                            )
                            patchSplit({ payers })
                          }}
                        />
                      ) : splitReady ? (
                        peso(payersOf(previewExpense).find((item) => item.id === member.id)?.amount || (selected ? billTotal : paid || 0))
                      ) : null
                    }
                  />
                </button>
              )
            })}
            <TallyButton
              variant="neutral"
              size="lg"
              icon={<DesignIcon name="plus" />}
              onClick={() => setMultiPayers(true)}
            >
              {t(lang, "addMorePayer")}
            </TallyButton>
            {showMulti && billTotal > 0 ? (
              <p className="px-2 font-sans text-sm text-text-subtitle">
                {payerDiff === 0
                  ? peso(0)
                  : payerDiff > 0
                    ? t(lang, "payerLeft").replace("{amt}", peso(payerDiff))
                    : t(lang, "payerOver").replace("{amt}", peso(-payerDiff))}
              </p>
            ) : null}
            <div className="flex items-center justify-between px-2 pt-2">
              <p className="font-sans text-sm text-text-subtitle">{t(lang, "totalExpense")}</p>
              <p className="font-mono text-sm font-semibold text-text-heading">{peso(billTotal)}</p>
            </div>
            <TallyButton variant="primary" size="lg" icon={null} onClick={() => setSheet(null)}>
              {t(lang, "done")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={sheet === "split"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "splitBetween")}</DrawerTitle>
            <p className="font-sans text-base text-text-subtitle">{t(lang, "splitBetweenHint")}</p>
          </DrawerHeader>
          <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto px-4 pb-6">
            <MemberChipRow
              className="mx-0 px-0"
              members={roster}
              selected={liveDraft.participants}
              onToggle={toggleParticipant}
            />
            <div>
              <p className="font-sans text-lg font-medium text-text-heading">{t(lang, "split")}</p>
              <p className="font-sans text-base text-text-subtitle">{t(lang, "pickSplitMethod")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SelectChip text={t(lang, "even")} selected={method === "even"} onClick={() => patchSplit({ method: "even" })} />
              <SelectChip
                text={t(lang, "byItem")}
                selected={method === "item"}
                onClick={() => {
                  patchSplit({ method: "item" })
                  setSheet("item")
                }}
              />
              <SelectChip
                text={t(lang, "customAmounts")}
                selected={method === "custom" && liveDraft.customKind === "amount"}
                onClick={() => patchSplit({ method: "custom", customKind: "amount", custom: {} })}
              />
              <SelectChip
                text={t(lang, "customPercents")}
                selected={method === "custom" && liveDraft.customKind === "percent"}
                onClick={() => patchSplit({ method: "custom", customKind: "percent", custom: {} })}
              />
              <SelectChip
                text={t(lang, "customShares")}
                selected={method === "custom" && liveDraft.customKind === "share"}
                onClick={() => patchSplit({ method: "custom", customKind: "share", custom: {} })}
              />
            </div>
            {liveDraft.method === "custom" ? (
              <div className="flex flex-col gap-2">
                {roster.map((member) => (
                  <MemberAmountRow
                    key={member.id}
                    name={member.name}
                    selected={Boolean((liveDraft.custom[member.id] || "").trim())}
                    value={
                      <Input
                        className="w-28 font-mono"
                        inputMode="decimal"
                        value={liveDraft.custom[member.id] ?? ""}
                        onChange={(event) =>
                          patchSplit({
                            participants: includePerson(liveDraft, member.id),
                            custom: { ...liveDraft.custom, [member.id]: event.target.value },
                          })
                        }
                      />
                    }
                  />
                ))}
                {liveDraft.customKind === "amount" ? (
                  <TallyButton
                    variant="neutral"
                    size="lg"
                    icon={null}
                    onClick={() => {
                      const bill = parsePeso(liveDraft.amount)
                      if (!(bill > 0)) return
                      const filled = liveDraft.participants.filter((id) => (liveDraft.custom[id] || "").trim())
                      const blank = liveDraft.participants.filter((id) => !(liveDraft.custom[id] || "").trim())
                      if (!blank.length) return
                      const used = filled.reduce((sum, id) => sum + (parsePeso(liveDraft.custom[id]) || 0), 0)
                      const left = bill - used
                      if (!(left > 0)) return
                      const each = Math.floor(left / blank.length)
                      let rest = left - each * blank.length
                      const custom = { ...liveDraft.custom }
                      blank.forEach((id) => {
                        const value = each + (rest > 0 ? 1 : 0)
                        if (rest > 0) rest -= 1
                        custom[id] = plain(value)
                      })
                      patchSplit({ custom })
                    }}
                  >
                    {t(lang, "splitRestEqual")}
                  </TallyButton>
                ) : null}
                {liveDraft.customKind === "amount" || liveDraft.customKind === "percent" ? (
                  <p className="px-2 font-sans text-sm text-text-subtitle">
                    {(() => {
                      const bill = liveDraft.customKind === "percent" ? 10000 : parsePeso(liveDraft.amount)
                      const sum = liveDraft.participants.reduce((total, id) => {
                        const raw = liveDraft.custom[id] || ""
                        const value = liveDraft.customKind === "percent" ? parsePercent(raw) : parsePeso(raw)
                        return total + (Number.isFinite(value) ? value : 0)
                      }, 0)
                      if (!Number.isFinite(bill)) return ""
                      const diff = bill - sum
                      if (liveDraft.customKind === "percent") {
                        return diff === 0
                          ? "100%"
                          : diff > 0
                            ? t(lang, "percentLeft").replace("{n}", String(diff / 100))
                            : `${(-diff / 100).toFixed(2)}% over`
                      }
                      return diff === 0
                        ? peso(0)
                        : diff > 0
                          ? t(lang, "splitLeft").replace("{amt}", peso(diff))
                          : t(lang, "customOver").replace("{amt}", peso(-diff))
                    })()}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="flex items-center justify-between px-2">
              <p className="font-sans text-sm text-text-subtitle">{t(lang, "totalExpense")}</p>
              <p className="font-mono text-sm font-semibold text-text-heading">{peso(billTotal)}</p>
            </div>
            <TallyButton variant="primary" size="lg" icon={null} onClick={() => setSheet(null)}>
              {t(lang, "done")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={sheet === "item"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "byItem")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex max-h-[70dvh] flex-col gap-3 overflow-y-auto px-4 pb-6">
            {liveDraft.items.map((item, index) => (
              <div key={index} className="flex flex-col gap-2 rounded-form-field border border-card-stroke p-3">
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] gap-2">
                  <Input
                    maxLength={60}
                    value={item.name}
                    placeholder={`${t(lang, "item")} ${index + 1}`}
                    aria-label={`${t(lang, "item")} ${index + 1}`}
                    onChange={(event) => {
                      const items = liveDraft.items.slice()
                      items[index] = { ...item, name: event.target.value }
                      patchSplit({ items })
                    }}
                  />
                  <Input
                    inputMode="decimal"
                    className="font-mono"
                    value={item.price}
                    placeholder="0.00"
                    aria-label={`${t(lang, "amount")} ${index + 1}`}
                    onChange={(event) => {
                      const items = liveDraft.items.slice()
                      items[index] = { ...item, price: event.target.value }
                      patchSplit({ items })
                    }}
                  />
                </div>
                <MemberChipRow
                  className="mx-0 px-0"
                  members={roster}
                  selected={item.eaters.filter((id) => liveDraft.participants.includes(id))}
                  onToggle={(id) => {
                    const showing = item.eaters.includes(id) && liveDraft.participants.includes(id)
                    const items = liveDraft.items.slice()
                    const eaters = showing
                      ? item.eaters.filter((eater) => eater !== id)
                      : item.eaters.includes(id)
                        ? item.eaters
                        : item.eaters.concat(id)
                    items[index] = { ...item, eaters }
                    patchSplit({
                      items,
                      participants: showing ? liveDraft.participants : includePerson(liveDraft, id),
                    })
                  }}
                />
              </div>
            ))}
            <TallyButton
              variant="neutral"
              size="lg"
              icon={<DesignIcon name="plus" />}
              onClick={() => patchSplit({ items: [...liveDraft.items, newItemDraft(trip, liveDraft.participants)] })}
            >
              {t(lang, "addMoreItem")}
            </TallyButton>
            <Input
              inputMode="decimal"
              className="font-mono"
              value={liveDraft.receipt}
              placeholder={t(lang, "receipt")}
              onChange={(event) => patch({ receipt: event.target.value })}
            />
            {liveDraft.receipt.trim() ? (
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
                    <TallyButton variant="outline" size="md" icon={null} onClick={splitRemainder}>
                      {t(lang, "splitRest")}
                    </TallyButton>
                  </AlertAction>
                </Alert>
              ) : remainder < 0 ? (
                <Alert>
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
            <TallyButton variant="primary" size="lg" icon={null} onClick={() => setSheet(null)}>
              {t(lang, "done")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={sheet === "more"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "moreOptions")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto px-4 pb-6">
            <p className="font-sans text-base font-medium text-text-heading">{t(lang, "treatSomeone")}</p>
            <MemberChipRow
              className="mx-0 px-0"
              members={roster}
              selected={liveDraft.treats.map((treat) => treat.id)}
              onToggle={(id) => {
                const on = liveDraft.treats.some((treat) => treat.id === id)
                patchSplit({
                  participants: includePerson(liveDraft, id),
                  treats: on
                    ? liveDraft.treats.filter((treat) => treat.id !== id)
                    : [...liveDraft.treats, { id, sponsors: [], amount: "" }],
                })
              }}
            />
            {liveDraft.treats.map((treat, index) => (
              <div key={treat.id} className="flex flex-col gap-2 rounded-form-field border border-card-stroke p-3">
                <p className="font-sans text-sm font-medium">{memberName(trip, treat.id)}</p>
                <MemberChipRow
                  className="mx-0 px-0"
                  members={roster.filter((member) => member.id !== treat.id)}
                  selected={
                    treat.sponsors.length
                      ? treat.sponsors
                      : liveDraft.participants.filter(
                          (id) => id !== treat.id && !liveDraft.treats.some((row) => row.id === id)
                        )
                  }
                  onToggle={(id) => {
                    const current = treat.sponsors.length
                      ? treat.sponsors
                      : liveDraft.participants.filter(
                          (item) => item !== treat.id && !liveDraft.treats.some((row) => row.id === item)
                        )
                    const sponsors = current.includes(id)
                      ? current.filter((item) => item !== id)
                      : [...current, id]
                    const treats = liveDraft.treats.slice()
                    treats[index] = { ...treat, sponsors }
                    patchSplit({ participants: includePerson(liveDraft, id), treats })
                  }}
                />
                <Input
                  className="font-mono"
                  inputMode="decimal"
                  value={treat.amount}
                  placeholder={t(lang, "treatAmount")}
                  onChange={(event) => {
                    const treats = liveDraft.treats.slice()
                    treats[index] = { ...treat, amount: event.target.value }
                    patchSplit({ treats })
                  }}
                />
              </div>
            ))}
            <p className="font-sans text-base font-medium text-text-heading">{t(lang, "discountPerson")}</p>
            {roster.map((member) => (
              <MemberAmountRow
                key={member.id}
                name={member.name}
                value={
                  <Input
                    className="w-28 font-mono"
                    inputMode="decimal"
                    value={liveDraft.discounts[member.id] ?? ""}
                    placeholder="0.00"
                    onChange={(event) =>
                      patchSplit({
                        participants: event.target.value.trim()
                          ? includePerson(liveDraft, member.id)
                          : liveDraft.participants,
                        discounts: { ...liveDraft.discounts, [member.id]: event.target.value },
                      })
                    }
                  />
                }
              />
            ))}
            <label className="flex items-center justify-between gap-3 px-1">
              <span className="font-sans text-base font-medium text-text-heading">{t(lang, "sc")}</span>
              <Switch checked={liveDraft.sc} onCheckedChange={(checked) => patch({ sc: !!checked })} />
            </label>
            {liveDraft.id ? (
              <Input
                maxLength={140}
                value={liveDraft.note}
                placeholder={t(lang, "audit")}
                onChange={(event) => patch({ note: event.target.value })}
              />
            ) : null}
            <TallyButton variant="primary" size="lg" icon={null} onClick={() => setSheet(null)}>
              {t(lang, "done")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={sheet === "photo"} onOpenChange={(next) => !next && setSheet(null)} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader className="text-center">
            <DrawerTitle>{t(lang, "addPhotoTitle")}</DrawerTitle>
            <p className="font-sans text-base text-text-subtitle">{t(lang, "addPhotoHint")}</p>
          </DrawerHeader>
          <div className="flex flex-col gap-4 px-4 pb-6">
            <label className="flex items-center justify-between gap-3">
              <span className="font-sans text-base font-medium text-text-heading">{t(lang, "receiptOnly")}</span>
              <Switch
                checked={liveDraft.photoType === "receipt"}
                onCheckedChange={(checked) => patch({ photoType: checked ? "receipt" : "memory" })}
              />
            </label>
            <TallyButton
              variant="neutral"
              size="lg"
              icon={<DesignIcon name="image" />}
              disabled={photoBusy}
              onClick={() => photoRef.current?.click()}
            >
              {t(lang, "uploadPhoto")}
            </TallyButton>
            {liveDraft.photoUrl ? (
              <TallyButton
                variant="ghost"
                size="lg"
                icon={null}
                onClick={() => patch({ photoUrl: "", photoType: "memory" })}
              >
                {t(lang, "removePhoto")}
              </TallyButton>
            ) : null}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

function paidSummary(lang: Lang, trip: Trip, draft: ExpenseDraft, as: string) {
  if (draft.payers.length > 1) return draft.payers.map((row) => memberName(trip, row.id)).join(", ")
  if (draft.payer === as) return t(lang, "paidByYou")
  return memberName(trip, draft.payer)
}

function splitSummary(lang: Lang, method: "even" | "item" | "custom", customKind: ExpenseDraft["customKind"]) {
  if (method === "item") return t(lang, "byItem")
  if (method === "custom") {
    const key: CopyKey =
      customKind === "percent" ? "customPercents" : customKind === "share" ? "customShares" : "customAmounts"
    return t(lang, key)
  }
  return t(lang, "even")
}
