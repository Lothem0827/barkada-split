"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { ExpensePhotoViewer } from "@/components/barkada/expense-photo-viewer"
import { ExpenseSheet } from "@/components/barkada/expense-sheet"
import { DesignIcon } from "@/components/design-system/icons"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { ExpenseTicket } from "@/components/ui/expense-ticket"
import { TallyButton } from "@/components/ui/tally-button"
import { TallyHeader } from "@/components/ui/tally-header"
import { toast } from "@/components/ui/toast"
import { payersOf, sharesOf, totalOf } from "@/lib/calc"
import { expenseThumbUrl } from "@/lib/image-utils"
import { t, type CopyKey } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import {
  canEditExpense,
  editExpenseDraft,
  isTreasurer,
  memberName,
  photosOf,
  type Expense,
  type ExpenseDraft,
} from "@/lib/types"

const METHOD_KEY: Record<Expense["method"], CopyKey> = {
  even: "even",
  item: "item",
  exclude: "exclude",
  libre: "libre",
  custom: "custom",
}

function expenseStamp(ts: number) {
  const date = new Date(ts)
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", hour12: true })
    .replace(" ", "")
    .toUpperCase()
  return `${day} • ${time}`
}

function canDeleteExpense(
  as: string,
  treasurer: boolean,
  expense: Expense
) {
  if (expense.status === "approved" && expense.pendingEdit) return false
  if (expense.status === "rejected" || expense.status === "pending") {
    return expense.addedBy === as || treasurer
  }
  return treasurer
}

export function ExpenseDetailView({
  tripId,
  expenseId,
  onBack,
}: {
  tripId: string
  expenseId: string
  onBack?: () => void
}) {
  const router = useRouter()
  const store = useBarkada()
  const { state, trip, deleteExpense, openTrip } = store
  const { lang, as, onboarded } = state
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [photoIndex, setPhotoIndex] = useState<number | null>(null)

  useEffect(() => {
    if (!onboarded) {
      router.replace("/onboarding")
      return
    }
    const found = state.lakads.find((item) => item.id === tripId)
    if (!found) {
      router.replace("/")
      return
    }
    if (state.activeId !== tripId) openTrip(tripId)
  }, [tripId, onboarded, state.lakads, state.activeId, openTrip, router])

  useEffect(() => {
    if (!trip || trip.id !== tripId) return
    if (!trip.expenses.some((item) => item.id === expenseId)) {
      router.replace("/lakad/" + tripId)
    }
  }, [trip, tripId, expenseId, router])

  function back() {
    if (onBack) {
      onBack()
      return
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
      return
    }
    router.replace("/lakad/" + tripId)
  }

  if (!onboarded || !trip || trip.id !== tripId) return null

  const expense = trip.expenses.find((item) => item.id === expenseId)
  if (!expense) return null

  const treasurer = isTreasurer(state, trip)
  const canEdit = !(expense.status === "approved" && expense.pendingEdit) && canEditExpense(state, trip, expense)
  const canDelete = canDeleteExpense(as, treasurer, expense)
  const payers = payersOf(expense)
  const shares = sharesOf(trip, expense)
  const cents = totalOf(expense)

  function openEdit() {
    if (!trip || !expense) return
    setDraft(editExpenseDraft(trip, expense, as))
    setExpenseOpen(true)
  }

  function runDelete() {
    if (!expense) return
    const result = deleteExpense(expense.id)
    toast.add({ title: result.message, timeout: 1800 })
    setConfirmOpen(false)
    if (!result.ok) return
    if (onBack) {
      onBack()
      return
    }
    router.replace("/lakad/" + tripId)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <TallyHeader
        variant="subtitle"
        title={t(lang, "expensePage")}
        subtitle={trip.name}
        leftIcon="back"
        onHome={back}
        homeLabel={t(lang, "backShort")}
        rightIcon="delete"
        onSettings={() => setConfirmOpen(true)}
        settingsLabel={t(lang, "del")}
        hideRight={!canDelete}
        rightClassName="text-icon-error"
      />

      <main className="flex flex-1 flex-col px-4 pt-4 pb-28">
        <ExpenseTicket
          title={expense.title}
          cents={cents}
          src={expenseThumbUrl(expense)}
          fronted={payers.map((row) => ({
            id: row.id,
            name: memberName(trip, row.id),
          }))}
          timestamp={expenseStamp(expense.ts)}
          method={t(lang, METHOD_KEY[expense.method])}
          items={expense.items.map((item, index) => ({
            id: `${expense.id}-${index}`,
            name: item.name,
            cents: item.price,
          }))}
          shares={trip.members
            .filter((member) => (shares[member.id] || 0) > 0)
            .map((member) => ({
              id: member.id,
              name: member.name,
              cents: shares[member.id] || 0,
            }))}
          frontedLabel={t(lang, "frontedBy")}
          timestampLabel={t(lang, "expenseTimestamp")}
          methodLabel={t(lang, "splitMethod")}
          totalLabel={t(lang, "totalExpense")}
        />
        {photosOf(expense).length ? (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-sm font-semibold text-muted-foreground">{t(lang, "viewPhotos")}</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photosOf(expense).map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setPhotoIndex(index)}
                  aria-label={t(lang, photo.type === "receipt" ? "receiptPhoto" : "memoryPhoto")}
                  className="relative size-16 shrink-0 overflow-hidden rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </main>

      {canEdit ? (
        <div className="fixed inset-x-0 bottom-0 flex justify-center px-4 pb-[max(8px,env(safe-area-inset-bottom))]">
          <TallyButton size="lg" onClick={openEdit}>
            <DesignIcon name="editExpense" data-icon="inline-start" />
            {t(lang, "edit")}
          </TallyButton>
        </div>
      ) : null}

      {photoIndex != null && photosOf(expense).length ? (
        <ExpensePhotoViewer
          photos={photosOf(expense)}
          index={photoIndex}
          title={expense.title}
          lang={lang}
          onClose={() => setPhotoIndex(null)}
          onIndexChange={setPhotoIndex}
        />
      ) : null}

      <ExpenseSheet
        key={draft?.id ?? (expenseOpen ? "edit" : "closed")}
        open={expenseOpen}
        draft={draft}
        onDraftChange={setDraft}
        onOpenChange={(open) => {
          setExpenseOpen(open)
          if (!open) setDraft(null)
        }}
      />

      <Drawer
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "deleteAsk")}</DrawerTitle>
            <DrawerDescription>{t(lang, "deleteBody")}</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Button size="cta" variant="destructive" onClick={runDelete}>
              {t(lang, "del")}
            </Button>
            <Button size="cta" variant="outline" onClick={() => setConfirmOpen(false)}>
              {t(lang, "cancel")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
