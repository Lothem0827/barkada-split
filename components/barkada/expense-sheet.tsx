"use client"

import { Fragment, useMemo, useRef, useState } from "react"
import { CircleDollarSignIcon, ImagePlusIcon, PlusIcon, XIcon } from "lucide-react"

import {
  ExpenseFormSection,
  ExpenseFormSectionHeader,
} from "@/components/barkada/expense-form-section"
import { MemberChipRow } from "@/components/barkada/member-chip-row"
import { MemberShareRow } from "@/components/barkada/member-share-row"
import { PayerChip } from "@/components/barkada/payer-chip"
import { SplitMethodChip } from "@/components/barkada/split-method-chip"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { draftToExpense, parsePeso, peso, plain, sharesOf } from "@/lib/calc"
import { avatarToneAt } from "@/lib/avatar-tones"
import { compressImage } from "@/lib/image-utils"
import { toast } from "@/components/ui/toast"
import { t, type CopyKey } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  METHODS,
  activeMembers,
  newItemDraft,
  type ExpenseDraft,
  type SplitMethod,
} from "@/lib/types"
import { cn } from "cn"

const METHOD_KEY: Record<SplitMethod, CopyKey> = {
  even: "even",
  item: "item",
  exclude: "exclude",
  libre: "libre",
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
  const [payerOpen, setPayerOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const savingRef = useRef(false)
  const photoRef = useRef<HTMLInputElement>(null)

  function handleOpenChange(next: boolean) {
    if (!next) {
      savingRef.current = false
      setSaving(false)
      setPayerOpen(false)
      setSplitOpen(false)
    }
    onOpenChange(next)
  }

  const preview = useMemo(() => {
    if (!trip || !draft) return null
    return draftToExpense(trip, draft)
  }, [trip, draft])

  if (!trip || !draft) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto rounded-t-4xl border-0 bg-expense-sheet">
          <DrawerHeader>
            <DrawerTitle className="font-heading text-xl font-bold">{t(state.lang, "add")}</DrawerTitle>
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
  const willPend = !(liveTrip.open || treasurer)
  const parsed = preview ?? draftToExpense(liveTrip, liveDraft)
  const receiptCents = liveDraft.receipt.trim() ? parsePeso(liveDraft.receipt) : NaN
  const remainder = Number.isFinite(receiptCents) ? receiptCents - parsed.e.amount : 0
  const payerOrder = [
    ...roster.filter((member) => member.id === state.as),
    ...roster.filter((member) => member.id !== state.as),
  ]
  const selectedPayer = roster.find((member) => member.id === draft.payer) ?? payerOrder[0]
  const selectedPayerTone = avatarToneAt(
    Math.max(
      0,
      payerOrder.findIndex((member) => member.id === selectedPayer?.id)
    )
  )
  const existing = draft.id ? trip.expenses.find((expense) => expense.id === draft.id) : undefined
  const shares =
    parsed.e.amount > 0
      ? sharesOf(trip, {
          ...parsed.e,
          id: "preview",
          addedBy: state.as,
          status: "approved",
          ts: 0,
          at: existing?.at ?? 0,
        })
      : {}
  const shareMembers = trip.members.filter((member) => (shares[member.id] || 0) > 0)

  function patch(next: Partial<ExpenseDraft>) {
    onDraftChange({ ...liveDraft, ...next })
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
    patch({
      items: [
        ...liveDraft.items,
        { name: t(lang, "sukli"), price: plain(remainder), eaters: roster.map((m) => m.id) },
      ],
    })
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection="down" showSwipeHandle>
      <DrawerContent className="mx-auto rounded-t-4xl border-0 bg-expense-sheet [--drawer-bleed-background:var(--expense-sheet)]">
        <DrawerHeader className="px-4 pt-0 pb-2">
          <DrawerTitle className="font-heading text-xl font-bold text-foreground">
            {draft.id ? t(lang, "edit") : t(lang, "add")}
          </DrawerTitle>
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
                      className="h-auto border-0 bg-transparent px-0 text-center font-heading text-4xl leading-10 font-extrabold text-expense-amount shadow-none placeholder:text-expense-amount/40 focus-visible:ring-0"
                    />
                    <p className="text-lg font-medium text-muted-foreground">{t(lang, "amount")}</p>
                  </div>
                </ExpenseFormSection>
              ) : null}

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
                    selectedPayer ? (
                      <PayerChip
                        name={selectedPayer.name}
                        tone={selectedPayerTone}
                        selected
                        emphasis
                        label={selectedPayer.name}
                      />
                    ) : null
                  }
                />
                {payerOpen ? (
                  <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain">
                    {payerOrder.map((member, index) => (
                      <PayerChip
                        key={member.id}
                        name={member.name}
                        tone={avatarToneAt(index)}
                        selected={draft.payer === member.id}
                        label={
                          member.id === state.as
                            ? t(lang, "payerMe").replace("{name}", member.name)
                            : member.name
                        }
                        onClick={() =>
                          patch({
                            payer: member.id,
                            ex: draft.ex.filter((item) => item !== member.id),
                          })
                        }
                      />
                    ))}
                  </div>
                ) : null}
              </ExpenseFormSection>

              <ExpenseFormSection
                className={cn(!splitOpen && "gap-0 p-0")}
                padding={!splitOpen ? "none" : "default"}
              >
                <div className={cn(!splitOpen && "flex flex-col gap-0 p-6 pb-0")}>
                  <ExpenseFormSectionHeader
                    label={t(lang, "split")}
                    expanded={splitOpen}
                    onToggle={() => setSplitOpen((open) => !open)}
                    selection={
                      <SplitMethodChip
                        label={t(lang, METHOD_KEY[draft.method])}
                        selected
                        emphasis
                      />
                    }
                  />
                  {splitOpen ? (
                    <div className="mt-4 flex w-full flex-col gap-2">
                      <div className="flex gap-2">
                        {METHODS.slice(0, 2).map((method) => (
                          <SplitMethodChip
                            key={method.id}
                            label={t(lang, METHOD_KEY[method.id])}
                            selected={draft.method === method.id}
                            onClick={() => patch({ method: method.id })}
                          />
                        ))}
                      </div>
                      <div className="flex gap-2">
                        {METHODS.slice(2).map((method) => (
                          <SplitMethodChip
                            key={method.id}
                            label={t(lang, METHOD_KEY[method.id])}
                            selected={draft.method === method.id}
                            onClick={() => patch({ method: method.id })}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
                {!splitOpen && shareMembers.length > 0 ? (
                  <div className="px-2 pb-2">
                    <div className="flex flex-col gap-4 rounded-3xl bg-muted p-6">
                      {shareMembers.map((member, index) => (
                        <Fragment key={member.id}>
                          {index > 0 ? <div className="border-t border-border" /> : null}
                          <MemberShareRow
                            name={member.name}
                            tone={avatarToneAt(
                              Math.max(
                                0,
                                payerOrder.findIndex((row) => row.id === member.id)
                              )
                            )}
                            amountLabel={peso(shares[member.id] || 0)}
                          />
                        </Fragment>
                      ))}
                    </div>
                  </div>
                ) : null}
              </ExpenseFormSection>

              {draft.method === "exclude" || draft.method === "libre" ? (
                <ExpenseFormSection>
                  <FieldLabel className="text-base font-semibold text-muted-foreground">
                    {draft.method === "libre" ? t(lang, "libreWho") : t(lang, "excludeWho")}
                  </FieldLabel>
                  <MemberChipRow
                    className="mx-0 px-0"
                    members={[
                      ...roster.filter((member) => member.id !== draft.payer),
                      ...roster.filter((member) => member.id === draft.payer),
                    ]}
                    selected={draft.ex}
                    onToggle={(id) => {
                      const selected = draft.ex.includes(id)
                      if (!selected && draft.ex.length >= roster.length - 1) return
                      patch({
                        ex: selected ? draft.ex.filter((item) => item !== id) : [...draft.ex, id],
                      })
                    }}
                    disabled={(id) => !draft.ex.includes(id) && draft.ex.length >= roster.length - 1}
                  />
                  {draft.ex.includes(draft.payer) ? (
                    <Alert>
                      <AlertDescription>
                        {(draft.method === "libre" ? t(lang, "abonoLibre") : t(lang, "abonoPwera")).replace(
                          "{name}",
                          trip.members.find((member) => member.id === draft.payer)?.name ?? ""
                        )}
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </ExpenseFormSection>
              ) : null}

              {draft.method === "item" ? (
                <ExpenseFormSection className="gap-3">
                  <FieldSet>
                    <FieldLegend variant="label">{t(lang, "items")}</FieldLegend>
                    <FieldDescription>{t(lang, "itemsHint")}</FieldDescription>
                    {draft.items.map((item, index) => {
                      const allOn = roster.length > 0 && roster.every((member) => item.eaters.includes(member.id))
                      return (
                        <div key={index} className="flex flex-col gap-2 rounded-xl bg-muted p-3">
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
                                  patch({ items })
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
                                patch({ items })
                              }}
                            />
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-11"
                              aria-label={t(lang, "del")}
                              onClick={() => patch({ items: draft.items.filter((_, i) => i !== index) })}
                            >
                              <XIcon />
                            </Button>
                          </div>
                          <MemberChipRow
                            className="mx-0 px-0"
                            members={roster}
                            selected={item.eaters}
                            onToggle={(id) => {
                              const items = draft.items.slice()
                              const eaters = item.eaters.includes(id)
                                ? item.eaters.filter((eater) => eater !== id)
                                : item.eaters.concat(id)
                              items[index] = { ...item, eaters }
                              patch({ items })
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
                                patch({ items })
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
                      onClick={() => patch({ items: [...draft.items, newItemDraft(trip)] })}
                    >
                      <PlusIcon data-icon="inline-start" />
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
                  </FieldSet>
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
                </ExpenseFormSection>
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
              {draft.photoUrl ? (
                <ExpenseFormSection className="gap-3">
                  <div className="flex items-start gap-2">
                    <img src={draft.photoUrl} alt="" className="size-18 rounded-lg object-cover" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <ToggleGroup
                        variant="outline"
                        spacing={1}
                        className="flex w-full"
                        value={[draft.photoType === "receipt" ? "receipt" : "memory"]}
                        onValueChange={(next) => {
                          const picked = next[next.length - 1]
                          if (picked === "memory" || picked === "receipt") patch({ photoType: picked })
                        }}
                      >
                        <ToggleGroupItem value="memory" className="min-h-10 flex-1 px-2 text-xs">
                          {t(lang, "memoryPhoto")}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="receipt" className="min-h-10 flex-1 px-2 text-xs">
                          {t(lang, "receiptPhoto")}
                        </ToggleGroupItem>
                      </ToggleGroup>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => patch({ photoUrl: "", photoType: "memory" })}
                      >
                        <XIcon data-icon="inline-start" />
                        {t(lang, "removePhoto")}
                      </Button>
                    </div>
                  </div>
                </ExpenseFormSection>
              ) : (
                <ExpenseFormSection padding="compact">
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => photoRef.current?.click()}
                    className={cn(
                      "inline-flex items-center justify-center gap-2 text-base font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                    )}
                  >
                    <ImagePlusIcon className="size-5" aria-hidden />
                    {t(lang, "addPhoto")}
                  </button>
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
              <CircleDollarSignIcon data-icon="inline-start" />
              {draft.id ? t(lang, "save") : willPend ? t(lang, "submitApproval") : t(lang, "saveApprove")}
            </Button>
          </DrawerFooter>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}
