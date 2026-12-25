import type { ReactNode } from "react"

import { AmountDisplay } from "@/components/barkada/amount-display"
import { TallyAvatar } from "@/components/ui/tally-avatar"
import { peso } from "@/lib/calc"
import { cn } from "cn"

const STAMP_PATH =
  "M18.571 0.000C18.571 3.866 21.705 7.000 25.571 7.000C29.437 7.000 32.571 3.866 32.571 0.000C32.571 0.000 39.143 0.000 39.143 0.000C39.143 3.866 42.277 7.000 46.143 7.000C50.009 7.000 53.143 3.866 53.143 0.000C53.143 0.000 59.714 0.000 59.714 0.000C59.714 3.866 62.848 7.000 66.714 7.000C70.580 7.000 73.714 3.866 73.714 0.000C73.714 0.000 80.286 0.000 80.286 0.000C80.286 3.866 83.420 7.000 87.286 7.000C91.031 7.000 94.089 4.059 94.276 0.360C94.276 0.360 94.286 0.000 94.286 0.000C94.286 0.000 100.857 0.000 100.857 0.000C100.857 3.866 103.991 7.000 107.857 7.000C111.602 7.000 114.660 4.059 114.848 0.360C114.848 0.360 114.857 0.000 114.857 0.000C114.857 0.000 121.429 0.000 121.429 0.000C121.429 3.866 124.563 7.000 128.429 7.000C132.174 7.000 135.232 4.059 135.420 0.360C135.420 0.360 135.429 0.000 135.429 0.000C135.429 0.000 142.000 0.000 142.000 0.000C142.000 5.523 146.477 10.000 152.000 10.000C152.000 10.000 152.000 18.571 152.000 18.571C148.134 18.571 145.000 21.705 145.000 25.571C145.000 29.437 148.134 32.571 152.000 32.571C152.000 32.571 152.000 39.143 152.000 39.143C148.134 39.143 145.000 42.277 145.000 46.143C145.000 50.009 148.134 53.143 152.000 53.143C152.000 53.143 152.000 59.715 152.000 59.715C148.134 59.715 145.000 62.849 145.000 66.715C145.000 70.460 147.941 73.518 151.640 73.705C151.640 73.705 152.000 73.715 152.000 73.715C152.000 73.715 152.000 80.286 152.000 80.286C148.134 80.286 145.000 83.420 145.000 87.286C145.000 91.031 147.941 94.089 151.640 94.276C151.640 94.276 152.000 94.286 152.000 94.286C152.000 94.286 152.000 100.857 152.000 100.857C148.134 100.857 145.000 103.991 145.000 107.857C145.000 111.602 147.941 114.660 151.640 114.848C151.640 114.848 152.000 114.857 152.000 114.857C152.000 114.857 152.000 121.429 152.000 121.429C148.134 121.429 145.000 124.563 145.000 128.429C145.000 132.295 148.134 135.429 152.000 135.429C152.000 135.429 152.000 142.000 152.000 142.000C146.477 142.000 142.000 146.477 142.000 152.000C142.000 152.000 135.429 152.000 135.429 152.000C135.429 148.134 132.295 145.000 128.429 145.000C124.563 145.000 121.429 148.134 121.429 152.000C121.429 152.000 114.857 152.000 114.857 152.000C114.857 148.134 111.723 145.000 107.857 145.000C103.991 145.000 100.857 148.134 100.857 152.000C100.857 152.000 94.286 152.000 94.286 152.000C94.286 148.134 91.152 145.000 87.286 145.000C83.420 145.000 80.286 148.134 80.286 152.000C80.286 152.000 73.714 152.000 73.714 152.000C73.714 148.134 70.580 145.000 66.714 145.000C62.848 145.000 59.714 148.134 59.714 152.000C59.714 152.000 53.143 152.000 53.143 152.000C53.143 148.134 50.009 145.000 46.143 145.000C42.277 145.000 39.143 148.134 39.143 152.000C39.143 152.000 32.571 152.000 32.571 152.000C32.571 148.134 29.437 145.000 25.571 145.000C21.705 145.000 18.571 148.134 18.571 152.000C18.571 152.000 10.000 152.000 10.000 152.000C10.000 146.477 5.523 142.000 0.000 142.000C0.000 142.000 0.000 135.429 0.000 135.429C3.866 135.429 7.000 132.295 7.000 128.429C7.000 124.563 3.866 121.429 0.000 121.429C0.000 121.429 0.000 114.857 0.000 114.857C3.866 114.857 7.000 111.723 7.000 107.857C7.000 104.112 4.059 101.054 0.360 100.866C0.360 100.866 0.000 100.857 0.000 100.857C0.000 100.857 0.000 94.286 0.000 94.286C3.866 94.286 7.000 91.152 7.000 87.286C7.000 83.541 4.059 80.482 0.360 80.295C0.360 80.295 0.000 80.286 0.000 80.286C0.000 80.286 0.000 73.715 0.000 73.715C3.866 73.715 7.000 70.581 7.000 66.715C7.000 62.970 4.059 59.911 0.360 59.724C0.360 59.724 0.000 59.715 0.000 59.715C0.000 59.715 0.000 53.143 0.000 53.143C3.866 53.143 7.000 50.009 7.000 46.143C7.000 42.277 3.866 39.143 0.000 39.143C0.000 39.143 0.000 32.571 0.000 32.571C3.866 32.571 7.000 29.437 7.000 25.571C7.000 21.826 4.059 18.768 0.360 18.580C0.360 18.580 0.000 18.571 0.000 18.571C0.000 18.571 0.000 10.000 0.000 10.000C5.523 10.000 10.000 5.523 10.000 0.000C10.000 0.000 18.571 0.000 18.571 0.000ZM26.000 18.000C21.582 18.000 18.000 21.582 18.000 26.000C18.000 26.000 18.000 126.000 18.000 126.000C18.000 130.418 21.582 134.000 26.000 134.000C26.000 134.000 126.000 134.000 126.000 134.000C130.418 134.000 134.000 130.418 134.000 126.000C134.000 126.000 134.000 26.000 134.000 26.000C134.000 21.582 130.418 18.000 126.000 18.000C126.000 18.000 26.000 18.000 26.000 18.000Z"

type ExpenseTicketPerson = {
  id: string
  name: string
  cents?: number
}

type ExpenseTicketItem = {
  id: string
  name: string
  cents: number
}

function TicketRule() {
  return <div className="h-px w-full bg-divider-light" />
}

function TicketTear({
  edge,
  cut,
}: {
  edge: "top" | "bottom"
  cut: "dash" | "holes"
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute -right-2.5 -left-2.5 flex h-5 items-center justify-between",
        edge === "top" ? "-top-2.5" : "-bottom-2.5"
      )}
    >
      <span className="size-5 shrink-0 rounded-full bg-surface" />
      {cut === "dash" ? (
        <span className="ticket-dash min-w-0 flex-1" />
      ) : (
        Array.from({ length: 16 }, (_, index) => (
          <span key={index} className="size-3.5 shrink-0 rounded-full bg-surface" />
        ))
      )}
      <span className="size-5 shrink-0 rounded-full bg-surface" />
    </div>
  )
}

function MetaRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex w-full items-center justify-between gap-3">
      <p className="font-mono text-base leading-5 text-text-subtitle">{label}</p>
      <div className="font-mono text-base leading-5 font-semibold text-text-heading">
        {children}
      </div>
    </div>
  )
}

function PersonChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <TallyAvatar name={name} size="sm" />
      <span>{name}</span>
    </span>
  )
}

function ExpenseTicket({
  title,
  cents,
  src,
  fronted,
  timestamp,
  method,
  shares,
  items = [],
  frontedLabel,
  timestampLabel,
  methodLabel,
  totalLabel,
  className,
}: {
  title: string
  cents: number
  src?: string
  fronted: readonly ExpenseTicketPerson[]
  timestamp: string
  method: string
  shares: readonly ExpenseTicketPerson[]
  items?: readonly ExpenseTicketItem[]
  frontedLabel: string
  timestampLabel: string
  methodLabel: string
  totalLabel: string
  className?: string
}) {
  return (
    <div
      data-slot="expense-ticket"
      className={cn("flex w-full flex-col overflow-visible", className)}
    >
      <div className="flex flex-col items-center justify-center gap-12 rounded-t-4xl bg-card px-8 py-12">
        <div className="flex flex-col items-center justify-center gap-6">
          {src ? (
            <div className="relative size-stamp shrink-0">
              <span className="absolute top-1/2 left-1/2 size-stamp-photo -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover object-center" />
              </span>
              <svg
                viewBox="0 0 152 152"
                className="absolute inset-0 size-full text-stamp-frame"
                aria-hidden
              >
                <path d={STAMP_PATH} fill="currentColor" fillRule="evenodd" />
              </svg>
            </div>
          ) : null}
          <div className="flex flex-col items-center gap-3">
            <AmountDisplay
              size="lg"
              cents={cents}
              showZeroCents
              className="font-mono font-bold text-button-primary"
              wholeClassName="text-4xl leading-10"
              centsClassName="text-4xl leading-10"
            />
            <p className="font-mono text-base leading-5 text-text-heading">{title}</p>
          </div>
        </div>
      </div>

      <div className="relative flex flex-col items-center overflow-visible bg-card px-8 pt-8 pb-ticket-end">
        <TicketTear edge="top" cut="dash" />
        <div className="flex w-full flex-col items-start gap-5">
          <MetaRow label={frontedLabel}>
            <span className="inline-flex flex-wrap items-center justify-end gap-2">
              {fronted.map((person) => (
                <PersonChip key={person.id} name={person.name} />
              ))}
            </span>
          </MetaRow>
          <TicketRule />
          <MetaRow label={timestampLabel}>{timestamp}</MetaRow>
          <TicketRule />
          <MetaRow label={methodLabel}>{method}</MetaRow>
          <TicketRule />
          {items.length ? (
            <>
              <div className="flex w-full flex-col gap-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex w-full items-center justify-between gap-3 font-mono text-base leading-5 font-semibold text-text-heading"
                  >
                    <span className="min-w-0 wrap-break-word">{item.name}</span>
                    <span className="shrink-0">{peso(item.cents)}</span>
                  </div>
                ))}
              </div>
              <TicketRule />
            </>
          ) : null}
          <div className="flex w-full flex-col gap-3">
            {shares.map((person) => (
              <div
                key={person.id}
                className="flex w-full items-center justify-between gap-3 font-mono text-base leading-5 font-semibold text-text-heading"
              >
                <PersonChip name={person.name} />
                <span>{peso(person.cents ?? 0)}</span>
              </div>
            ))}
          </div>
          <TicketRule />
          <MetaRow label={totalLabel}>{peso(cents)}</MetaRow>
        </div>
        <TicketTear edge="bottom" cut="holes" />
      </div>
    </div>
  )
}

export { ExpenseTicket }
export type { ExpenseTicketItem, ExpenseTicketPerson }
