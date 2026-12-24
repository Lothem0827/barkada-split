"use client"

import { useState } from "react"
import { ReceiptIcon } from "lucide-react"

import { ArmButton } from "@/components/barkada/arm-button"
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
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ExpenseItemsCard } from "@/components/ui/expense-items-card"
import {
  ExpenseSummaryRow,
  type ExpenseSummaryChip,
} from "@/components/ui/expense-summary-row"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { TripFilterButton } from "@/components/ui/tally-button-compose"
import { payersOf, peso, pesoParts, sharesOf, totalOf, treatedIds } from "@/lib/calc"
import { t, type CopyKey } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  canEditExpense,
  isTreasurer,
  memberName,
  type Expense,
  type Lang,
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

function shareChips(
  trip: Trip,
  expense: Expense,
  lang: Lang
): ExpenseSummaryChip[] {
  const shares = sharesOf(trip, expense)
  const chips: ExpenseSummaryChip[] = []
  for (const id of treatedIds(expense)) {
    const treat = expense.splitVersion === 2 ? expense.treats?.find((row) => row.id === id) : undefined
    chips.push({
      id: `treat-${id}`,
      label: treat?.amount
        ? t(lang, "partialTreat").replace("{name}", memberName(trip, id)).replace("{amt}", peso(treat.amount))
        : `${t(lang, "freeFor")} ${memberName(trip, id)}`,
      variant: "success",
    })
  }
  for (const member of trip.members) {
    if (expense.participants?.length && !expense.participants.includes(member.id)) {
      chips.push({
        id: `out-${member.id}`,
        label: `${member.name} · ${t(lang, "notIn")}`,
      })
    }
  }
  for (const member of trip.members) {
    const cents = shares[member.id] || 0
    if (cents <= 0) continue
    const parts = pesoParts(cents)
    chips.push({
      id: member.id,
      label: `${member.name} • ${parts.sign}${parts.whole}${parts.cents}`,
    })
  }
  return chips
}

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
  const [menuId, setMenuId] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  if (!trip) return null
  const active = trip
  const { lang, as } = state
  const treasurer = isTreasurer(state, active)
  const newest = (a: Expense, b: Expense) => b.ts - a.ts
  const visible = active.expenses.filter(
    (expense) => expense.id !== hiddenExpenseId
  )
  const pending = visible
    .filter((expense) => expense.status === "pending")
    .slice()
    .sort(newest)
  const proposals = treasurer
    ? visible
        .filter(
          (expense) => expense.status === "approved" && expense.pendingEdit
        )
        .slice()
        .sort(newest)
    : []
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
  const waiting = activeMembers(active).filter((member) => !member.claimedByUid)
  const showInvite = waiting.length > 0 && !isSeedTripId(active.id)
  const actionRows = filtered.filter(
    (expense) => expense.status !== "approved" || expense.pendingEdit
  )
  const cardRows = filtered.filter(
    (expense) => expense.status === "approved" && !expense.pendingEdit
  )
  const menuExpense = menuId
    ? active.expenses.find((expense) => expense.id === menuId)
    : undefined
  const menuProps = menuExpense ? itemProps(menuExpense) : null

  function itemProps(expense: Expense) {
    const mine = expense.addedBy === as
    const proposal = expense.status === "approved" && !!expense.pendingEdit
    const recoverable = expense.status === "rejected" && (mine || treasurer)
    return {
      trip: active,
      expense,
      proposalActions: proposal && treasurer,
      onApprove:
        expense.status === "pending" && treasurer
          ? () => onApprove(expense.id)
          : undefined,
      onReject:
        expense.status === "pending" && treasurer
          ? (reason: string) => onReject(expense.id, reason)
          : undefined,
      onApproveEdit:
        proposal && treasurer ? () => onApproveEdit(expense.id) : undefined,
      onRejectEdit:
        proposal && treasurer ? () => onRejectEdit(expense.id) : undefined,
      onEdit: proposal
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
        <ExpenseSummaryCard
          trip={active}
          viewerId={as}
          lang={lang}
          now={now}
          onSettle={onSettle}
        />
        {showInvite ? (
          <PendingMembersBanner
            lang={lang}
            count={waiting.length}
            onInvite={onInvite}
          />
        ) : null}
      </div>

      <section className="mt-6 flex flex-col gap-2">
        <SectionHeaderLabel
          label={`${t(lang, "gastos")} (${filtered.length})`}
          action={<TripFilterButton onClick={() => setFilterOpen(true)} />}
        />

        {filtered.length ? (
          <div className="flex flex-col gap-2">
            {actionRows.map((expense) => (
              <ExpenseItem key={expense.id} {...itemProps(expense)} />
            ))}
            {cardRows.length ? (
              <ExpenseItemsCard>
                {cardRows.map((expense) => {
                  const actions = itemProps(expense)
                  const hasMenu = !!(actions.onEdit || actions.onDelete)
                  return (
                    <ExpenseSummaryRow
                      key={expense.id}
                      title={expense.title}
                      detail={`${payerLabel(active, expense)} ${t(lang, "paidBy")} • ${t(lang, METHOD_KEY[expense.method])}`}
                      cents={totalOf(expense)}
                      src={expense.photoUrl ?? undefined}
                      open={openId === expense.id}
                      items={expense.items.map((item, index) => ({
                        id: `${expense.id}-${index}`,
                        name: item.name,
                        cents: item.price,
                      }))}
                      chips={shareChips(active, expense, lang)}
                      onDetailClick={() =>
                        setOpenId((id) =>
                          id === expense.id ? null : expense.id
                        )
                      }
                      onMore={hasMenu ? () => setMenuId(expense.id) : undefined}
                    />
                  )
                })}
              </ExpenseItemsCard>
            ) : null}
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

      <Drawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        swipeDirection="down"
        showSwipeHandle
      >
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
