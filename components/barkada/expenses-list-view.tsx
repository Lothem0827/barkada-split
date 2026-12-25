"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { expenseDetail, METHOD_KEY, payerLabel } from "@/components/barkada/gastos-view"
import { DesignIcon } from "@/components/design-system/icons"
import { ExpenseRow } from "@/components/ui/expense-row"
import { ExpenseSummarySheet } from "@/components/ui/expense-summary-sheet"
import { Header } from "@/components/ui/header"
import { IconButton } from "@/components/ui/icon-button"
import { SelectChip } from "@/components/ui/select-chip"
import { TallyButton } from "@/components/ui/tally-button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { peso, sharesOf, totalOf } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { toast } from "@/components/ui/toast"
import {
  canEditExpense,
  isTreasurer,
  memberName,
} from "@/lib/types"

export function ExpensesListPage({
  tripId,
  initialTab = "approved",
}: {
  tripId: string
  initialTab?: "approved" | "pending"
}) {
  const router = useRouter()
  const store = useBarkada()
  const { state, trip, openTrip } = store
  const [tab, setTab] = useState<"approved" | "pending">(initialTab)
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [actionsOpen, setActionsOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [summaryId, setSummaryId] = useState<string | null>(null)
  const [rejectOpen, setRejectOpen] = useState(false)

  const active = trip?.id === tripId ? trip : state.lakads.find((item) => item.id === tripId)
  const lang = state.lang
  const treasurer = active ? isTreasurer(state, active) : false

  useEffect(() => {
    if (state.activeId !== tripId) openTrip(tripId, "gastos")
  }, [openTrip, state.activeId, tripId])

  const rows = useMemo(() => {
    if (!active) return []
    return active.expenses
      .filter((expense) =>
        tab === "pending" ? expense.status === "pending" : expense.status === "approved"
      )
      .filter((expense) =>
        query.trim()
          ? expense.title.toLowerCase().includes(query.trim().toLowerCase())
          : true
      )
      .slice()
      .sort((a, b) => b.ts - a.ts)
  }, [active, query, tab])

  if (!active) return null

  const summaryExpense = summaryId
    ? active.expenses.find((expense) => expense.id === summaryId)
    : undefined
  const pendingIds = rows.filter((expense) => expense.status === "pending").map((expense) => expense.id)

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  function approveSelected() {
    selected.forEach((id) => {
      const result = store.approveExpense(id)
      toast.add({ title: result.message, timeout: 1800 })
    })
    setSelected([])
    setSelecting(false)
  }

  return (
    <div className="min-h-dvh bg-surface pb-28">
      {selecting ? (
        <Header
          variant="left"
          title={t(lang, "selectPending")}
          subtitle={t(lang, "selectPendingHint")}
          right={<IconButton icon="close" onClick={() => setSelecting(false)} />}
        />
      ) : (
        <Header
          title={t(lang, "tripExpenses")}
          left={<IconButton icon="back" onClick={() => router.push("/lakad/" + tripId)} />}
          right={
            searchOpen ? (
              <IconButton
                icon="close"
                onClick={() => {
                  setSearchOpen(false)
                  setQuery("")
                }}
              />
            ) : (
              <IconButton icon="search" onClick={() => setSearchOpen(true)} />
            )
          }
        />
      )}

      <div className="flex flex-col gap-4 px-4">
        {searchOpen ? (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(lang, "searchExpenses")}
            className="h-12 w-full rounded-full border border-card-stroke bg-fill-subtle px-4 font-sans text-base text-text-heading outline-none"
          />
        ) : selecting ? (
          <div className="flex items-center justify-between">
            <p className="font-sans text-lg font-medium text-text-heading">
              {t(lang, "selectedCount").replace("{n}", String(selected.length))}
            </p>
            <SelectChip
              text={
                selected.length === pendingIds.length
                  ? t(lang, "clearSelection")
                  : t(lang, "selectAll")
              }
              selected={selected.length === pendingIds.length && pendingIds.length > 0}
              onClick={() =>
                setSelected(
                  selected.length === pendingIds.length ? [] : pendingIds
                )
              }
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <SelectChip
              text={t(lang, "filterApproved")}
              selected={tab === "approved"}
              onClick={() => setTab("approved")}
            />
            <SelectChip
              text={t(lang, "pending")}
              selected={tab === "pending"}
              onClick={() => setTab("pending")}
            />
            <SelectChip
              text={t(lang, "moreFilter")}
              onClick={() => setMoreOpen(true)}
            />
            <IconButton icon="moreExpenseActions" onClick={() => setMoreOpen(true)} />
          </div>
        )}

        <div className="flex flex-col gap-2">
          {rows.map((expense) => (
            <ExpenseRow
              key={expense.id}
              title={expense.title}
              detail={expenseDetail(active, expense, lang)}
              amount={peso(totalOf(expense))}
              src={expense.photoUrl ?? undefined}
              selectable={selecting}
              selected={selected.includes(expense.id)}
              pending={!selecting && tab === "pending" && treasurer}
              rejectLabel={t(lang, "reject")}
              approveLabel={t(lang, "approve")}
              onSelect={() => toggle(expense.id)}
              onApprove={
                !selecting && expense.status === "pending" && treasurer
                  ? () => store.approveExpense(expense.id)
                  : undefined
              }
              onReject={
                !selecting && expense.status === "pending" && treasurer
                  ? () => {
                      setSelected([expense.id])
                      setRejectOpen(true)
                    }
                  : undefined
              }
              onClick={() => {
                if (selecting) {
                  toggle(expense.id)
                  return
                }
                setSummaryId(expense.id)
              }}
            />
          ))}
        </div>
      </div>

      {tab === "pending" && treasurer ? (
        <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2">
            <TallyButton
              variant="primary"
              size="lg"
              onClick={() => {
                if (selecting) approveSelected()
                else {
                  const result = store.approveAllPending()
                  toast.add({ title: result.message, timeout: 1800 })
                }
              }}
            >
              {t(lang, "approveAll").replace(
                "{n}",
                String(selecting ? selected.length : pendingIds.length)
              )}
            </TallyButton>
            {selecting ? (
              <IconButton icon="moreExpenseActions" onClick={() => setActionsOpen(true)} />
            ) : null}
          </div>
        </div>
      ) : null}

      <Drawer open={moreOpen} onOpenChange={setMoreOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "moreActions")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">
            <TallyButton
              variant="secondary"
              size="lg"
              onClick={() => {
                setMoreOpen(false)
                setTab("pending")
                setSelecting(true)
              }}
            >
              {t(lang, "selectMultiple")}
            </TallyButton>
            <TallyButton
              variant="neutral"
              size="lg"
              icon={<DesignIcon name="filter" />}
              onClick={() => {
                setMoreOpen(false)
                setSearchOpen(true)
              }}
            >
              {t(lang, "moreFilter")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={actionsOpen} onOpenChange={setActionsOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
          <DrawerHeader>
            <DrawerTitle>
              {t(lang, "selectedCount").replace("{n}", String(selected.length))}
            </DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">
            <TallyButton variant="primary" size="lg" onClick={approveSelected}>
              {t(lang, "approveAll").replace("{n}", String(selected.length))}
            </TallyButton>
            <TallyButton
              variant="neutral"
              size="lg"
              onClick={() => {
                setActionsOpen(false)
                setRejectOpen(true)
              }}
            >
              {t(lang, "rejectAll")}
            </TallyButton>
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer
        open={!!summaryExpense}
        onOpenChange={(open) => {
          if (!open) setSummaryId(null)
        }}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto rounded-t-4xl">
          {summaryExpense ? (
            <ExpenseSummarySheet
              title={summaryExpense.title}
              amountCents={totalOf(summaryExpense)}
              photos={summaryExpense.photoUrl ? [summaryExpense.photoUrl] : []}
              payerName={payerLabel(active, summaryExpense)}
              methodLabel={t(lang, METHOD_KEY[summaryExpense.method])}
              shares={Object.entries(sharesOf(active, summaryExpense))
                .filter(([, cents]) => cents > 0)
                .map(([id, cents]) => ({
                  id,
                  name: memberName(active, id),
                  cents,
                }))}
              frontedByLabel={t(lang, "frontedBy")}
              splitMethodLabel={t(lang, "splitMethodLabel")}
              totalLabel={t(lang, "totalExpense")}
              editLabel={t(lang, "edit")}
              deleteLabel={t(lang, "del")}
              onEdit={
                canEditExpense(state, active, summaryExpense)
                  ? () => {
                      setSummaryId(null)
                      router.push("/lakad/" + tripId + "/expense/" + summaryExpense.id)
                    }
                  : undefined
              }
              onDelete={
                treasurer
                  ? () => {
                      store.deleteExpense(summaryExpense.id)
                      setSummaryId(null)
                    }
                  : undefined
              }
            />
          ) : null}
        </DrawerContent>
      </Drawer>

      {rejectOpen ? (
        <Drawer open onOpenChange={setRejectOpen} swipeDirection="down" showSwipeHandle>
          <DrawerContent className="mx-auto">
            <DrawerHeader>
              <DrawerTitle>{t(lang, "returnReject")}</DrawerTitle>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 pb-6">
              {(["reasonWrong", "reasonSplit", "reasonDuplicate", "reasonCancel"] as const).map(
                (reason) => (
                  <TallyButton
                    key={reason}
                    variant="neutral"
                    size="lg"
                    onClick={() => {
                      selected.forEach((id) => store.rejectExpense(id, reason))
                      setRejectOpen(false)
                      setSelected([])
                      setSelecting(false)
                    }}
                  >
                    {t(lang, reason)}
                  </TallyButton>
                )
              )}
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  )
}
