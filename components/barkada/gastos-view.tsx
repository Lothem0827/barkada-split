"use client"

import { useState } from "react"
import { FunnelIcon, ReceiptIcon } from "lucide-react"

import { BalanceReminderBanner } from "@/components/barkada/balance-reminder-banner"
import { ExpenseItem } from "@/components/barkada/expense-item"
import { ExpenseSummaryCard } from "@/components/barkada/expense-summary-card"
import { PendingMembersBanner } from "@/components/barkada/pending-members-banner"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { t } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import { useBarkada } from "@/lib/store"
import { activeMembers, canEditExpense, isTreasurer, type Expense } from "@/lib/types"

type ExpenseFilter = "all" | "pending" | "approved"

export function GastosView({
  onEdit,
  onApprove,
  onApproveAll: _onApproveAll,
  onReject,
  onApproveEdit,
  onRejectEdit,
  onDelete,
  onInvite,
  onOpenWrapped: _onOpenWrapped,
  onSettle,
  hiddenExpenseId,
}: {
  onEdit: (id: string) => void
  onApprove: (id: string) => void
  onApproveAll: () => void
  onReject: (id: string, reason: string) => void
  onApproveEdit: (id: string) => void
  onRejectEdit: (id: string) => void
  onDelete: (id: string) => void
  onInvite: () => void
  onOpenWrapped: () => void
  onSettle: () => void
  hiddenExpenseId?: string | null
}) {
  const { state, trip, now } = useBarkada()
  const [filter, setFilter] = useState<ExpenseFilter>("all")
  const [filterOpen, setFilterOpen] = useState(false)
  if (!trip) return null
  const active = trip
  const { lang, as } = state
  const treasurer = isTreasurer(state, active)
  const newest = (a: Expense, b: Expense) => b.ts - a.ts
  const visible = active.expenses.filter((expense) => expense.id !== hiddenExpenseId)
  const pending = visible.filter((expense) => expense.status === "pending").slice().sort(newest)
  const proposals = treasurer
    ? visible.filter((expense) => expense.status === "approved" && expense.pendingEdit).slice().sort(newest)
    : []
  const rejected = visible.filter((expense) => expense.status === "rejected").slice().sort(newest)
  const proposalIds = new Set(proposals.map((expense) => expense.id))
  const approved = visible
    .filter((expense) => expense.status === "approved" && !proposalIds.has(expense.id))
    .slice()
    .sort(newest)
  const allItems = [...pending, ...proposals, ...rejected, ...approved]
  const filtered =
    filter === "pending"
      ? [...pending, ...proposals, ...rejected]
      : filter === "approved"
        ? approved
        : allItems
  const waiting = activeMembers(active).filter((member) => !member.claimedByUid)
  const showInvite = waiting.length > 0 && !isSeedTripId(active.id)

  function itemProps(expense: Expense) {
    const mine = expense.addedBy === as
    const proposal = expense.status === "approved" && !!expense.pendingEdit
    const recoverable = expense.status === "rejected" && (mine || treasurer)
    return {
      trip: active,
      expense,
      proposalActions: proposal && treasurer,
      onApprove: expense.status === "pending" && treasurer ? () => onApprove(expense.id) : undefined,
      onReject:
        expense.status === "pending" && treasurer ? (reason: string) => onReject(expense.id, reason) : undefined,
      onApproveEdit: proposal && treasurer ? () => onApproveEdit(expense.id) : undefined,
      onRejectEdit: proposal && treasurer ? () => onRejectEdit(expense.id) : undefined,
      onEdit:
        proposal
          ? undefined
          : canEditExpense(state, active, expense)
            ? () => onEdit(expense.id)
            : undefined,
      onDelete: proposal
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
        <ExpenseSummaryCard trip={active} viewerId={as} lang={lang} now={now} onSettle={onSettle} />
        {showInvite ? (
          <PendingMembersBanner lang={lang} count={waiting.length} onInvite={onInvite} />
        ) : null}
      </div>

      <section className="mt-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 px-2">
          <h2 className="min-w-0 flex-1 font-heading text-lg font-bold text-foreground">
            {t(lang, "gastos")} ({filtered.length})
          </h2>
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1.5 text-base font-semibold text-brand-muted"
            onClick={() => setFilterOpen(true)}
          >
            <FunnelIcon className="size-4" />
            {t(lang, "filterBy")}
          </button>
        </div>

        {filtered.length ? (
          <div className="flex flex-col gap-2">
            {filtered.map((expense) => (
              <ExpenseItem key={expense.id} {...itemProps(expense)} />
            ))}
          </div>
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

      <Drawer open={filterOpen} onOpenChange={setFilterOpen} swipeDirection="down" showSwipeHandle>
        <DrawerContent className="mx-auto">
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
                {t(lang, key)}
              </Button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
