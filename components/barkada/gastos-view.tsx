"use client"

import { useEffect, useRef, useState } from "react"
import { ReceiptIcon } from "lucide-react"

import { ArmButton } from "@/components/barkada/arm-button"
import { BalanceReminderBanner } from "@/components/barkada/balance-reminder-banner"
import { ExpenseItem } from "@/components/barkada/expense-item"
import { ExpenseSyncBadge } from "@/components/barkada/expense-sync-badge"
import { ExpenseSummaryCard } from "@/components/barkada/expense-summary-card"
import { PendingMembersBanner } from "@/components/barkada/pending-members-banner"
import { ViewAsBar } from "@/components/barkada/profile-sheet"
import { TripQuickActions } from "@/components/barkada/quick-actions"
import { ActiveFilterChip, FilteredEmpty } from "@/components/ui/active-filter"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ExpenseItemsCard } from "@/components/ui/expense-items-card"
import { ExpenseSummaryRow } from "@/components/ui/expense-summary-row"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { TripFilterButton } from "@/components/ui/tally-button-compose"
import { payersOf, totalOf } from "@/lib/calc"
import { expenseThumbUrl } from "@/lib/image-utils"
import { visibleEditRejection } from "@/lib/expense-edit"
import { t, type CopyKey } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  canEditExpense,
  canReviewExpenseEdit,
  isRemovedViewer,
  isTreasurer,
  memberName,
  type Expense,
  type Trip,
} from "@/lib/types"

const METHOD_KEY: Record<Expense["method"], CopyKey> = {
  even: "even",
  item: "item",
  exclude: "exclude",
  libre: "libre",
  custom: "custom",
}

function payerLabel(trip: Trip, expense: Expense) {
  const rows = payersOf(expense)
  if (rows.length > 1) return rows.map((row) => memberName(trip, row.id)).join(", ")
  return memberName(trip, expense.payer)
}

type ExpenseFilter = "all" | "pending" | "approved"

export function GastosView({
  onEdit,
  onApprove,
  onApproveAll: _onApproveAll,
  onReject,
  onApproveEdit,
  onRejectEdit,
  onDismissEditRejection,
  onDelete,
  onInvite,
  onOpenExpense,
  onSettle,
  onActivity,
  unreadActivity = 0,
  hiddenExpenseId,
}: {
  onEdit: (id: string) => void
  onApprove: (id: string) => void
  onApproveAll: () => void
  onReject: (id: string, reason: string) => void
  onApproveEdit: (id: string) => void
  onRejectEdit: (id: string) => void
  onDismissEditRejection?: (id: string) => void
  onDelete: (id: string) => void
  onInvite: () => void
  onOpenExpense: (id: string) => void
  onSettle: (focusKey?: string) => void
  onActivity?: () => void
  unreadActivity?: number
  hiddenExpenseId?: string | null
}) {
  const { state, trip, now } = useBarkada()
  const [filter, setFilter] = useState<ExpenseFilter>("all")
  const [filterOpen, setFilterOpen] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const listRef = useRef<HTMLElement | null>(null)
  const knownIds = useRef<Set<string> | null>(null)
  const [freshId, setFreshId] = useState<string | null>(null)
  const expenses = trip?.expenses

  useEffect(() => {
    if (!expenses) return
    const ids = new Set(expenses.map((expense) => expense.id))
    const seen = knownIds.current
    knownIds.current = ids
    if (!seen) return
    const added = expenses.find((expense) => !seen.has(expense.id))
    if (!added) return
    const start = window.setTimeout(() => setFreshId(added.id), 0)
    const clear = window.setTimeout(() => setFreshId(null), 700)
    return () => {
      window.clearTimeout(start)
      window.clearTimeout(clear)
    }
  }, [expenses])

  if (!trip) return null
  const active = trip
  const { lang, as } = state
  const readOnly = isRemovedViewer(state, active)
  const treasurer = !readOnly && isTreasurer(state, active)
  const newest = (a: Expense, b: Expense) => b.ts - a.ts
  const visible = active.expenses.filter(
    (expense) => expense.id !== hiddenExpenseId
  )
  const pending = visible
    .filter((expense) => expense.status === "pending")
    .slice()
    .sort(newest)
  const proposals = visible
    .filter((expense) => expense.status === "approved" && expense.pendingEdit)
    .slice()
    .sort(newest)
  const rejected = visible
    .filter((expense) => expense.status === "rejected")
    .slice()
    .sort(newest)
  const proposalIds = new Set(proposals.map((expense) => expense.id))
  const approved = visible
    .filter(
      (expense) => expense.status === "approved" && !proposalIds.has(expense.id)
    )
    .slice()
    .sort(newest)
  const allItems = [...pending, ...proposals, ...rejected, ...approved]
  const filtered =
    filter === "pending"
      ? [...pending, ...proposals, ...rejected]
      : filter === "approved"
        ? approved
        : allItems
  const filterCounts: Record<ExpenseFilter, number> = {
    all: allItems.length,
    pending: pending.length + proposals.length + rejected.length,
    approved: approved.length,
  }
  const filterEmpty: Record<Exclude<ExpenseFilter, "all">, CopyKey> = {
    pending: "filterEmptyPending",
    approved: "filterEmptyApproved",
  }
  const waiting = activeMembers(active).filter((member) => !member.claimedByUid)
  const showInvite = waiting.length > 0 && !isSeedTripId(active.id) && !readOnly
  const actionRows = filtered.filter(
    (expense) =>
      expense.status !== "approved" || expense.pendingEdit || visibleEditRejection(expense, as)
  )
  const cardRows = filtered.filter(
    (expense) =>
      expense.status === "approved" && !expense.pendingEdit && !visibleEditRejection(expense, as)
  )
  const pendingSyncIds = new Set(state.pendingExpenseIds[active.id] || [])
  const menuExpense = menuId
    ? active.expenses.find((expense) => expense.id === menuId)
    : undefined
  const menuProps = menuExpense ? itemProps(menuExpense) : null

  function itemProps(expense: Expense) {
    const mine = expense.addedBy === as
    const proposal = !readOnly && expense.status === "approved" && !!expense.pendingEdit
    const canReview = proposal && canReviewExpenseEdit(state, active, expense)
    const recoverable = !readOnly && expense.status === "rejected" && (mine || treasurer)
    return {
      trip: active,
      expense,
      proposalActions: canReview,
      pendingSync: pendingSyncIds.has(expense.id),
      onApprove:
        !readOnly && expense.status === "pending" && treasurer
          ? () => onApprove(expense.id)
          : undefined,
      onReject:
        !readOnly && expense.status === "pending" && treasurer
          ? (reason: string) => onReject(expense.id, reason)
          : undefined,
      onApproveEdit:
        canReview ? () => onApproveEdit(expense.id) : undefined,
      onRejectEdit:
        canReview ? () => onRejectEdit(expense.id) : undefined,
      onDismissEditRejection:
        !readOnly && visibleEditRejection(expense, as) && onDismissEditRejection
          ? () => onDismissEditRejection(expense.id)
          : undefined,
      onOpen: () => onOpenExpense(expense.id),
      onEdit: proposal
        ? undefined
        : !readOnly && canEditExpense(state, active, expense)
          ? () => onEdit(expense.id)
          : undefined,
      onDelete: readOnly || proposal
        ? undefined
        : expense.status === "rejected"
          ? recoverable
            ? () => onDelete(expense.id)
            : undefined
          : expense.status === "pending"
            ? mine || treasurer
              ? () => onDelete(expense.id)
              : undefined
            : treasurer
              ? () => onDelete(expense.id)
              : undefined,
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 px-0">
        <BalanceReminderBanner trip={active} viewerId={as} now={now} />
        <ExpenseSummaryCard
          trip={active}
          viewerId={as}
          lang={lang}
          now={now}
          onSettle={onSettle}
          onActivity={onActivity}
          unreadActivity={unreadActivity}
        />
        <TripQuickActions
          tripId={active.id}
          onSettle={onSettle}
          onReview={() => {
            setFilter("pending")
            listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
          }}
        />
        {showInvite ? (
          <PendingMembersBanner
            lang={lang}
            count={waiting.length}
            onInvite={onInvite}
          />
        ) : null}
        {state.showTestTools ? <ViewAsBar className="px-2" /> : null}
      </div>

      <section ref={listRef} className="mt-6 flex flex-col gap-2">
        <SectionHeaderLabel
          label={`${t(lang, "gastos")} (${filtered.length})`}
          action={<TripFilterButton onClick={() => setFilterOpen(true)} />}
        />
        {filter !== "all" ? (
          <div className="flex flex-wrap items-center gap-2 px-2">
            <ActiveFilterChip
              label={t(lang, filter === "pending" ? "pending" : "filterApproved")}
              clearLabel={t(lang, "filterClear")}
              onClear={() => setFilter("all")}
            />
          </div>
        ) : null}

        {filtered.length ? (
          <div className="flex flex-col gap-2">
            {actionRows.map((expense) => (
              <ExpenseItem
                key={expense.id}
                {...itemProps(expense)}
                justAdded={expense.id === freshId}
                onOpen={() => onOpenExpense(expense.id)}
              />
            ))}
            {cardRows.length ? (
              <ExpenseItemsCard>
                {cardRows.map((expense) => {
                  const actions = itemProps(expense)
                  const hasMenu = !!(actions.onEdit || actions.onDelete)
                  return (
                    <ExpenseSummaryRow
                      key={expense.id}
                      className={expense.id === freshId ? "expense-stack-in" : undefined}
                      title={expense.title}
                      detail={`${payerLabel(active, expense)} ${t(lang, "paidBy")} • ${t(lang, METHOD_KEY[expense.method])}`}
                      badge={pendingSyncIds.has(expense.id) ? <ExpenseSyncBadge lang={lang} /> : undefined}
                      cents={totalOf(expense)}
                      src={expenseThumbUrl(expense)}
                      onOpen={() => onOpenExpense(expense.id)}
                      onMore={hasMenu ? () => setMenuId(expense.id) : undefined}
                    />
                  )
                })}
              </ExpenseItemsCard>
            ) : null}
          </div>
        ) : filter !== "all" ? (
          <FilteredEmpty
            icon={<ReceiptIcon />}
            message={t(lang, filterEmpty[filter])}
            showAllLabel={t(lang, "filterShowAll")}
            onShowAll={() => setFilter("all")}
          />
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ReceiptIcon />
              </EmptyMedia>
              <EmptyTitle>{t(lang, "emptyGastos")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </section>

      <Drawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto h-fit">
          <DrawerHeader>
            <DrawerTitle>{t(lang, "filterBy")}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            {(
              [
                ["all", "filterAll"],
                ["pending", "pending"],
                ["approved", "filterApproved"],
              ] as const
            ).map(([value, key]) => (
              <Button
                key={value}
                variant={filter === value ? "default" : "outline"}
                size="cta"
                onClick={() => {
                  setFilter(value)
                  setFilterOpen(false)
                }}
              >
                {`${t(lang, key)} (${filterCounts[value]})`}
              </Button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>

      {menuExpense && menuProps ? (
        <Drawer
          open
          onOpenChange={(open) => {
            if (!open) setMenuId(null)
          }}
          swipeDirection="down"
          showSwipeHandle
        >
          <DrawerContent className="mx-auto">
            <DrawerHeader>
              <DrawerTitle>{menuExpense.title}</DrawerTitle>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 py-3 pb-[max(16px,env(safe-area-inset-bottom))]">
              {menuProps.onEdit ? (
                <Button
                  size="cta"
                  variant="outline"
                  onClick={() => {
                    setMenuId(null)
                    menuProps.onEdit?.()
                  }}
                >
                  {t(lang, "edit")}
                </Button>
              ) : null}
              {menuProps.onDelete ? (
                <ArmButton
                  className="w-full"
                  label={t(lang, "del")}
                  armedLabel={t(lang, "sureDel")}
                  cancelLabel={t(lang, "cancel")}
                  onConfirm={() => {
                    setMenuId(null)
                    menuProps.onDelete?.()
                  }}
                />
              ) : null}
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  )
}
