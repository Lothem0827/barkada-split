"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { useState } from "react"
import { ClockIcon, TriangleAlertIcon } from "lucide-react"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { ArmButton } from "@/components/barkada/arm-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MoreExpenseActionsButton } from "@/components/ui/icon-button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { ExpensePhotoViewer } from "@/components/barkada/expense-photo-viewer"
import { ExpenseSyncBadge } from "@/components/barkada/expense-sync-badge"
import { DeferredImage } from "@/components/ui/deferred-image"
import { namesList, payersOf, peso, sharesOf, splitFieldsOf, totalOf, treatedIds } from "@/lib/calc"
import { visibleEditRejection } from "@/lib/expense-edit"
import { expenseThumbUrl } from "@/lib/image-utils"
import { t, type CopyKey } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { memberName, photosOf, thumbnailOf, type Expense, type Lang, type Trip } from "@/lib/types"
import { cn } from "cn"

const METHOD_KEY: Record<Expense["method"], CopyKey> = {
  even: "even",
  item: "item",
  exclude: "exclude",
  libre: "libre",
  custom: "custom",
}

function payerLabel(trip: Trip, expense: Pick<Expense, "amount" | "sc" | "payer"> & Expense) {
  const rows = payersOf(expense)
  if (rows.length > 1) return rows.map((row) => memberName(trip, row.id)).join(", ")
  return memberName(trip, expense.payer)
}

function treatLabel(trip: Trip, expense: Expense, id: string, lang: Lang) {
  const treat = expense.splitVersion === 2 ? expense.treats?.find((row) => row.id === id) : undefined
  if (treat?.amount) {
    return t(lang, "partialTreat").replace("{name}", memberName(trip, id)).replace("{amt}", peso(treat.amount))
  }
  return `${t(lang, "freeFor")} ${memberName(trip, id)}`
}

function proposedOf(expense: Expense) {
  const next = expense.pendingEdit
  if (!next) return null
  return { ...expense, ...next, ...splitFieldsOf(next), pendingEdit: null }
}

const RETURN_REASONS = ["reasonWrong", "reasonSplit", "reasonDuplicate", "reasonCancel"] as const

const thumbClass = "h-auto min-h-[40px] whitespace-normal px-2 text-center leading-tight"

function sameList(left: string[], right: string[]) {
  if (left.length !== right.length) return false
  const a = left.slice().sort()
  const b = right.slice().sort()
  return a.every((id, index) => id === b[index])
}

function sameItems(left: Expense["items"], right: Expense["items"]) {
  if (left.length !== right.length) return false
  return left.every(
    (item, index) =>
      item.name === right[index].name && item.price === right[index].price && sameList(item.eaters, right[index].eaters)
  )
}

function reasonText(lang: Lang, reason?: string) {
  if (!reason) return ""
  if ((RETURN_REASONS as readonly string[]).includes(reason)) return t(lang, reason as (typeof RETURN_REASONS)[number])
  return reason
}

function proposalLines(trip: Trip, expense: Expense, lang: Lang) {
  const next = proposedOf(expense)
  if (!next) return []
  const lines: string[] = []
  if (next.title !== expense.title) {
    lines.push(t(lang, "diffTitle").replace("{from}", expense.title).replace("{to}", next.title))
  }
  if (totalOf(expense) !== totalOf(next)) lines.push(`${peso(totalOf(expense))} → ${peso(totalOf(next))}`)
  const beforePay = payersOf(expense)
    .map((row) => memberName(trip, row.id) + " " + peso(row.amount))
    .join(", ")
  const afterPay = payersOf(next)
    .map((row) => memberName(trip, row.id) + " " + peso(row.amount))
    .join(", ")
  if (beforePay !== afterPay) {
    lines.push(t(lang, "diffPayer").replace("{from}", beforePay).replace("{to}", afterPay))
  }
  if (next.method !== expense.method) {
    lines.push(
      t(lang, "diffMethod")
        .replace("{from}", t(lang, METHOD_KEY[expense.method]))
        .replace("{to}", t(lang, METHOD_KEY[next.method]))
    )
  }
  if (!sameList(expense.ex, next.ex)) lines.push(t(lang, "diffPeople"))
  if (!sameList(expense.participants || [], next.participants || [])) lines.push(t(lang, "diffPeople"))
  if (!sameItems(expense.items, next.items)) lines.push(t(lang, "diffItems"))
  const beforeShares = sharesOf(trip, expense)
  const afterShares = sharesOf(trip, next)
  trip.members.forEach((member) => {
    const before = beforeShares[member.id] || 0
    const after = afterShares[member.id] || 0
    if (before !== after) lines.push(`${member.name}: ${peso(before)} → ${peso(after)}`)
  })
  if (!lines.length) lines.push(t(lang, "diffDetails"))
  return lines
}

function splitLabel(expense: Expense, lang: Lang) {
  if (expense.items.length > 0) {
    return `Itemized (${expense.items.length})`
  }
  return t(lang, METHOD_KEY[expense.method])
}

export function ExpenseItem({
  trip,
  expense,
  proposalActions,
  onApprove,
  onReject,
  onApproveEdit,
  onRejectEdit,
  onDismissEditRejection,
  onEdit,
  onDelete,
  onOpen,
  justAdded = false,
  pendingSync = false,
}: {
  trip: Trip
  expense: Expense
  proposalActions?: boolean
  onApprove?: () => void
  onReject?: (reason: string) => void
  onApproveEdit?: () => void
  onRejectEdit?: () => void
  onDismissEditRejection?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onOpen?: () => void
  justAdded?: boolean
  pendingSync?: boolean
}) {
  const { state } = useBarkada()
  const { lang, as } = state
  const [expanded, setExpanded] = useState(false)
  const [returning, setReturning] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [photoIndex, setPhotoIndex] = useState(0)
  const photos = photosOf(expense)
  const thumbUrl = expenseThumbUrl(expense)
  const shares = sharesOf(trip, expense)
  const pending = expense.status === "pending"
  const rejected = expense.status === "rejected"
  const editRejection = visibleEditRejection(expense, as)
  const mine = expense.addedBy === as
  const hasMenu = !!(onEdit || onDelete)
  const hasItems = expense.items.length > 0
  const shareMembers = trip.members.filter((member) => (shares[member.id] || 0) > 0)

  return (
    <>
      <article
        role={onOpen ? "button" : undefined}
        tabIndex={onOpen ? 0 : undefined}
        onClick={onOpen}
        onKeyDown={
          onOpen
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  onOpen()
                }
              }
            : undefined
        }
        className={cn(
          rejected
            ? "rounded-4xl border border-amber-600 bg-amber-50 p-6 ring-2 ring-amber-500/80 dark:bg-amber-500/10"
            : pending
              ? "rounded-4xl bg-card p-6 ring-2 ring-dashed ring-amber-500/80"
              : "rounded-4xl bg-card p-6",
          onOpen && "cursor-pointer",
          justAdded && "expense-stack-in"
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {thumbUrl ? (
                <button
                  type="button"
                  className="size-12 shrink-0 overflow-hidden rounded-2xl bg-mascot-peach"
                  onClick={(event) => {
                    event.stopPropagation()
                    const thumbId = thumbnailOf(expense)?.id
                    const thumbIndex = Math.max(
                      0,
                      photos.findIndex((photo) => photo.id === thumbId)
                    )
                    setPhotoIndex(thumbIndex)
                    setPhotoOpen(true)
                  }}
                  aria-label={t(lang, "viewPhotos")}
                >
                  <DeferredImage src={thumbUrl} alt="" className="size-full object-cover" />
                </button>
              ) : null}
              <div className="flex min-w-0 flex-col gap-1.5">
                <p className="truncate text-base font-semibold text-foreground">{expense.title}</p>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground"
                  aria-expanded={expanded}
                  onClick={(event) => {
                    event.stopPropagation()
                    setExpanded((value) => !value)
                  }}
                >
                  {splitLabel(expense, lang)}
                  <DesignIcon name="expandProfileMenu"
                    className={`size-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <AmountDisplay
                cents={totalOf(expense)}
                wholeClassName="text-lg font-bold"
                centsClassName="text-sm"
              />
              {hasMenu ? (
                <MoreExpenseActionsButton
                  aria-label={expense.title}
                  onClick={(event) => {
                    event.stopPropagation()
                    setMenuOpen(true)
                  }}
                />
              ) : null}
            </div>
          </div>

          {pendingSync ? <ExpenseSyncBadge lang={lang} className="self-start" /> : null}

          {pending ? (
            mine ? (
              <Badge variant="secondary">
                <ClockIcon className="size-3.5" />
                {t(lang, "waitingTreas").replace("{name}", memberName(trip, trip.treasurer))}
              </Badge>
            ) : (
              <Badge variant="secondary">
                {t(lang, "pending")} · {t(lang, "addedBy")} {memberName(trip, expense.addedBy)}
              </Badge>
            )
          ) : null}
          {rejected ? (
            <Badge variant="secondary" className="h-auto whitespace-normal">
              <TriangleAlertIcon className="size-3.5 shrink-0" />
              {t(lang, "returnedBy")
                .replace("{name}", memberName(trip, trip.treasurer))
                .replace("{reason}", reasonText(lang, expense.rejectionReason))}
            </Badge>
          ) : null}
          {expense.pendingEdit ? (
            <div className="flex flex-col gap-2 rounded-xl border border-amber-500/70 bg-amber-500/10 p-3">
              <Badge variant="secondary" className="h-auto whitespace-normal">
                <DesignIcon name="editExpense" className="size-3.5 shrink-0" />
                {proposalActions
                  ? t(lang, "editProposed").replace("{name}", memberName(trip, expense.pendingEdit.editedBy))
                  : expense.addedBy === trip.treasurer
                    ? t(lang, "editWaiting").replace("{name}", memberName(trip, trip.treasurer))
                    : t(lang, "editWaitingBoth")
                        .replace("{creator}", memberName(trip, expense.addedBy))
                        .replace("{treasurer}", memberName(trip, trip.treasurer))}
              </Badge>
              <ul className="flex flex-col gap-1 text-sm">
                {proposalLines(trip, expense, lang).map((line, index) => (
                  <li key={index} className="wrap-break-word">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {editRejection ? (
            <div
              className="flex flex-col gap-2 rounded-xl border border-amber-500/70 bg-amber-500/10 p-3"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
            >
              <Badge variant="secondary" className="h-auto whitespace-normal">
                <TriangleAlertIcon className="size-3.5 shrink-0" />
                {editRejection.reviewerRole === "treasurer"
                  ? t(lang, "editRejectedByTreasurer").replace(
                      "{name}",
                      memberName(trip, editRejection.rejectedBy)
                    )
                  : t(lang, "editRejectedByCreator").replace(
                      "{name}",
                      memberName(trip, editRejection.rejectedBy)
                    )}
              </Badge>
              {onDismissEditRejection ? (
                <Button
                  type="button"
                  variant="outline"
                  className={thumbClass}
                  onClick={(event) => {
                    event.stopPropagation()
                    onDismissEditRejection()
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  {t(lang, "ok")}
                </Button>
              ) : null}
            </div>
          ) : null}

          {expanded ? (
            <>
              <div className="flex flex-wrap gap-1">
                {treatedIds(expense).map((id) => (
                  <Badge key={`treat-${id}`} variant="treat">
                    {treatLabel(trip, expense, id, lang)}
                  </Badge>
                ))}
                {trip.members
                  .filter((member) => expense.participants?.length && !expense.participants.includes(member.id))
                  .map((member) => (
                    <Badge key={`out-${member.id}`} variant="secondary">
                      {member.name} · {t(lang, "notIn")}
                    </Badge>
                  ))}
                {shareMembers.map((member) => (
                  <Badge key={member.id} variant="share">
                    <span className="font-semibold">{member.name}</span>
                    <span className="font-normal"> · </span>
                    <span className="font-semibold">{peso(shares[member.id])}</span>
                  </Badge>
                ))}
              </div>
              {hasItems ? (
                <div className="flex w-full flex-col gap-3 rounded-xl bg-muted p-4 text-xs text-foreground">
                  {expense.items.map((item, index) => (
                    <p key={index} className="wrap-break-word">
                      {item.name} · {peso(item.price)} · {namesList(trip, item.eaters) || t(lang, "everyone")}
                    </p>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {proposalActions && onApproveEdit && onRejectEdit ? (
            <div
              className="grid grid-cols-2 gap-2"
              onClick={(event) => event.stopPropagation()}
            >
              <Button className={thumbClass} onClick={onApproveEdit}>
                <DesignIcon name="check" data-icon="inline-start" />
                {t(lang, "approveEdit")}
              </Button>
              <Button variant="outline" className={thumbClass} onClick={onRejectEdit}>
                <DesignIcon name="reply" data-icon="inline-start" />
                {t(lang, "rejectEdit")}
              </Button>
            </div>
          ) : null}
          {pending && onApprove && onReject ? (
            returning ? (
              <div
                className="flex flex-wrap gap-2"
                onClick={(event) => event.stopPropagation()}
              >
                {RETURN_REASONS.map((reason) => (
                  <Button
                    key={reason}
                    variant="outline"
                    className={thumbClass}
                    onClick={() => {
                      setReturning(false)
                      onReject(reason)
                    }}
                  >
                    {t(lang, reason)}
                  </Button>
                ))}
              </div>
            ) : (
              <div
                className="grid grid-cols-2 gap-2"
                onClick={(event) => event.stopPropagation()}
              >
                <Button className={thumbClass} onClick={onApprove}>
                  {t(lang, "approve")}
                </Button>
                <Button variant="outline" className={thumbClass} onClick={() => setReturning(true)}>
                  <DesignIcon name="reply" data-icon="inline-start" />
                  {t(lang, "returnReject")}
                </Button>
              </div>
            )
          ) : null}
        </div>
      </article>

      {hasMenu ? (
        <Drawer open={menuOpen} onOpenChange={setMenuOpen} swipeDirection="down" showSwipeHandle>
          <DrawerContent className="mx-auto">
            <DrawerHeader>
              <DrawerTitle>{expense.title}</DrawerTitle>
            </DrawerHeader>
            <div className="flex flex-col gap-2 px-4 py-3 pb-[max(16px,env(safe-area-inset-bottom))]">
              {onEdit ? (
                <Button className="w-full"
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setMenuOpen(false)
                    onEdit()
                  }}
                >
                  {rejected ? t(lang, "fixResubmit") : t(lang, "edit")}
                </Button>
              ) : null}
              {onDelete ? (
                <ArmButton
                  className="w-full"
                  label={
                    rejected ? t(lang, "deleteBill") : pending && mine ? t(lang, "withdraw") : t(lang, "del")
                  }
                  armedLabel={
                    rejected
                      ? t(lang, "sureDeleteBill")
                      : pending && mine
                        ? t(lang, "sureWithdraw")
                        : t(lang, "sureDel")
                  }
                  cancelLabel={t(lang, "cancel")}
                  onConfirm={() => {
                    setMenuOpen(false)
                    onDelete()
                  }}
                />
              ) : null}
            </div>
          </DrawerContent>
        </Drawer>
      ) : null}
      {photoOpen && photos.length ? (
        <ExpensePhotoViewer
          photos={photos}
          index={photoIndex}
          title={expense.title}
          subtitle={`${payerLabel(trip, expense)} · ${peso(totalOf(expense))}`}
          lang={lang}
          onClose={() => setPhotoOpen(false)}
          onIndexChange={setPhotoIndex}
        />
      ) : null}
    </>
  )
}
