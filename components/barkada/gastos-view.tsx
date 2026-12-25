"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { PendingMembersBanner } from "@/components/barkada/pending-members-banner"
import { DesignIcon } from "@/components/design-system/icons"
import { AmountHeroInner, type AmountHeroInnerVariant } from "@/components/ui/amount-hero-inner"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { ExpenseRow } from "@/components/ui/expense-row"
import { ExpenseSummarySheet } from "@/components/ui/expense-summary-sheet"
import { QuickActionBanner } from "@/components/ui/quick-action-banner"
import { SectionHeaderLabel } from "@/components/ui/section-header-label"
import { SeeAllButton } from "@/components/ui/see-all-button"
import { TallyButton } from "@/components/ui/tally-button"
import { balances, payersOf, peso, sharesOf, totalOf, wrappedStats } from "@/lib/calc"
import { t, type CopyKey } from "@/lib/i18n"
import { isSeedTripId } from "@/lib/merge-trip"
import { useBarkada } from "@/lib/store"
import {
  activeMembers,
  canEditExpense,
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

function expenseDetail(trip: Trip, expense: Expense, lang: Parameters<typeof t>[0]) {
  return `${payerLabel(trip, expense)} ${t(lang, "paidBy")} • ${t(lang, METHOD_KEY[expense.method])}`
}

const RETURN_REASONS = [
  "reasonWrong",
  "reasonSplit",
  "reasonDuplicate",
  "reasonCancel",
] as const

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
  const router = useRouter()
  const { state, trip, now } = useBarkada()
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("all")
  const [filterOpen, setFilterOpen] = useState(false)
  const [summaryId, setSummaryId] = useState<string | null>(null)
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [rejectIds, setRejectIds] = useState<string[] | null>(null)

  if (!trip) return null
  const active = trip
  const { lang, as } = state
  const treasurer = isTreasurer(state, active)
  const newest = (a: Expense, b: Expense) => b.ts - a.ts
  const visible = active.expenses.filter((expense) => expense.id !== hiddenExpenseId)
  const pending = visible.filter((expense) => expense.status === "pending").slice().sort(newest)
  const proposals = treasurer
    ? visible
        .filter((expense) => expense.status === "approved" && expense.pendingEdit)
        .slice()
        .sort(newest)
    : []
  const approved = visible
    .filter((expense) => expense.status === "approved" && !expense.pendingEdit)
    .slice()
    .sort(newest)
  const filtered =
    filter === "pending"
      ? [...pending, ...proposals]
      : filter === "approved"
        ? approved
        : approved
  const waiting = activeMembers(active).filter((member) => !member.claimedByUid)
  const showInvite = waiting.length > 0 && !isSeedTripId(active.id)
  const members = activeMembers(active)
  const nets = balances(active)
  const myNet = nets[as] || 0
  const settledCount = members.filter((member) => (nets[member.id] || 0) === 0).length
  const settledPercent = members.length ? Math.round((settledCount / members.length) * 100) : 0
  const totalCents = wrappedStats(active, now).total
  const heroVariant: AmountHeroInnerVariant =
    myNet > 0 ? "owed" : myNet < 0 ? "owe" : "total"
  const inlinePending = filter === "pending" && pending.length > 0
  const summaryExpense = summaryId
    ? active.expenses.find((expense) => expense.id === summaryId)
    : undefined
  const rejectTargets = rejectIds ?? (rejectId ? [rejectId] : [])

  function canAct(expense: Expense) {
    return expense.status === "pending" && treasurer
  }

  function openList(tab?: "pending" | "approved") {
    const query = tab ? "?tab=" + tab : ""
    router.push("/lakad/" + active.id + "/expenses" + query)
  }

  return (
    <div className="flex flex-col gap-5">
      {inlinePending ? null : (
        <AmountHeroInner
          className="px-2"
          variant={heroVariant}
          amountCents={heroVariant === "total" ? totalCents : myNet}
          sideCents={heroVariant === "total" ? myNet : totalCents}
          settledPercent={settledPercent}
          settledCount={settledCount}
          memberCount={members.length}
          onSelect={() =>
            setFilter((current) =>
              current === "all" ? "pending" : current === "pending" ? "approved" : "all"
            )
          }
          onAction={onSettle}
        />
      )}

      {showInvite ? (
        <PendingMembersBanner lang={lang} count={waiting.length} onInvite={onInvite} />
      ) : null}

      {pending.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeaderLabel
            label={t(lang, "homeQuickActions")}
            action={<SeeAllButton onClick={() => openList("pending")} />}
          />
          <div className="no-scrollbar -mr-4 flex snap-x snap-mandatory gap-2 overflow-x-auto">
            <QuickActionBanner
              className="w-home-card shrink-0"
              kindLabel={t(lang, "approvalKind")}
              icon="review"
              iconClassName="text-button-primary"
              remainingCount={pending.length}
              totalCount={Math.max(pending.length, visible.length)}
              title={t(lang, "pendingQueue").replace("{n}", String(pending.length))}
              subtitle={t(lang, "reviewThisExpense")}
              onAction={() => setFilter("pending")}
            />
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <SectionHeaderLabel
          label={
            <button
              type="button"
              className="inline-flex items-center gap-1"
              onClick={() => setFilterOpen(true)}
            >
              {t(lang, "allExpenses").replace("{n}", String(filtered.length))}
              <DesignIcon name="chevronDown" aria-hidden className="size-4 text-text-heading" />
            </button>
          }
          action={<SeeAllButton onClick={() => openList()} />}
        />
        <div className="flex flex-col gap-2">
          {filtered.map((expense, index) => {
            const pendingActions = canAct(expense) && (inlinePending ? index === 0 : false)
            return (
              <ExpenseRow
                key={expense.id}
                title={expense.title}
                detail={expenseDetail(active, expense, lang)}
                amount={peso(totalOf(expense))}
                src={expense.photoUrl ?? undefined}
                pending={pendingActions}
                rejectLabel={t(lang, "reject")}
                approveLabel={t(lang, "approve")}
                onApprove={pendingActions ? () => onApprove(expense.id) : undefined}
                onReject={pendingActions ? () => setRejectId(expense.id) : undefined}
                onClick={() => {
                  if (expense.pendingEdit && treasurer) {
                    onApproveEdit(expense.id)
                    return
                  }
                  setSummaryId(expense.id)
                }}
              />
            )
          })}
        </div>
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
              <TallyButton
                key={value}
                variant={filter === value ? "primary" : "neutral"}
                size="lg"
                onClick={() => {
                  setFilter(value)
                  setFilterOpen(false)
                }}
              >
                {t(lang, key)}
              </TallyButton>
            ))}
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
              onDelete={
                treasurer || summaryExpense.addedBy === as
                  ? () => {
                      setSummaryId(null)
                      onDelete(summaryExpense.id)
                    }
                  : undefined
              }
              onEdit={
                canEditExpense(state, active, summaryExpense)
                  ? () => {
                      setSummaryId(null)
                      onEdit(summaryExpense.id)
                    }
                  : undefined
              }
            />
          ) : null}
        </DrawerContent>
      </Drawer>

      {rejectTargets.length ? (
        <Drawer
          open
          onOpenChange={(open) => {
            if (!open) {
              setRejectId(null)
              setRejectIds(null)
            }
          }}
          swipeDirection="down"
          showSwipeHandle
        >
          <DrawerContent className="mx-auto">
            <DrawerHeader>
              <DrawerTitle>{t(lang, "returnReject")}</DrawerTitle>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
              {RETURN_REASONS.map((reason) => (
                <TallyButton
                  key={reason}
                  variant="neutral"
                  size="lg"
                  onClick={() => {
                    rejectTargets.forEach((id) => onReject(id, reason))
                    setRejectId(null)
                    setRejectIds(null)
                  }}
                >
                  {t(lang, reason)}
                </TallyButton>
              ))}
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  )
}

export { expenseDetail, payerLabel, METHOD_KEY }
