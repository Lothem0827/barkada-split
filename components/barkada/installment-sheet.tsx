"use client"

import { useRef, useState } from "react"

import { PaymentDirection } from "@/components/barkada/payment-direction"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { parsePeso, peso, plain } from "@/lib/calc"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { memberName, type Transfer, type Trip } from "@/lib/types"

export function InstallmentSheet({
  open,
  onOpenChange,
  trip,
  row,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trip: Trip
  row: Transfer | null
}) {
  const { state, markPaid } = useBarkada()
  const { lang } = state
  const [value, setValue] = useState(() => (row ? plain(row.amount) : ""))
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  if (!row) return null
  const fromName = memberName(trip, row.from)
  const toName = memberName(trip, row.to)
  const parsed = parsePeso(value)
  const empty = !value.trim()
  const invalid = empty || !Number.isFinite(parsed) || parsed <= 0
  const over = !invalid && parsed > row.amount
  const error = invalid
    ? t(lang, "installmentInvalid")
    : over
      ? t(lang, "installmentOver").replace("{amt}", peso(row.amount))
      : ""
  const half = Math.floor(row.amount / 2)
  const showSuggested = row.pay !== row.amount

  function setAmount(cents: number) {
    setValue(plain(cents))
  }

  function submit() {
    if (!row || busyRef.current || error) return
    busyRef.current = true
    setBusy(true)
    const result = markPaid(row.from, row.to, parsed)
    toast.add({ title: result.message, timeout: 2200 })
    if (result.ok) onOpenChange(false)
    busyRef.current = false
    setBusy(false)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      swipeDirection="down"
      showSwipeHandle
    >
      <DrawerContent className="mx-auto">
        <DrawerHeader>
          <DrawerTitle>{t(lang, "installmentTitle")}</DrawerTitle>
          <DrawerDescription>
            {t(lang, "installmentBody").replace("{name}", toName)}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted p-4">
            <PaymentDirection from={fromName} to={toName} />
            <span className="shrink-0 font-heading text-lg font-bold text-foreground tabular-nums">
              {peso(row.amount)}
            </span>
          </div>

          <p className="text-sm font-semibold text-muted-foreground">
            {t(lang, "installmentOutstanding").replace(
              "{amt}",
              peso(row.amount)
            )}
          </p>

          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="installment-amount">
              {t(lang, "installmentAmountLabel")}
            </FieldLabel>
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-heading text-lg font-bold text-muted-foreground"
              >
                ₱
              </span>
              <Input
                id="installment-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                maxLength={14}
                value={value}
                aria-invalid={!!error}
                aria-describedby={
                  error ? "installment-error" : "installment-note"
                }
                className="h-14 rounded-2xl pl-9 font-heading text-2xl font-bold tabular-nums"
                onChange={(event) => setValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault()
                    submit()
                  }
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="xs"
                variant={
                  !invalid && !over && parsed === row.amount
                    ? "default"
                    : "outline"
                }
                className="h-9 rounded-full px-3.5 text-xs font-semibold"
                disabled={busy}
                onClick={() => setAmount(row.amount)}
              >
                {t(lang, "installmentFull").replace("{amt}", peso(row.amount))}
              </Button>
              {half > 0 ? (
                <Button
                  type="button"
                  size="xs"
                  variant={
                    !invalid && !over && parsed === half ? "default" : "outline"
                  }
                  className="h-9 rounded-full px-3.5 text-xs font-semibold"
                  disabled={busy}
                  onClick={() => setAmount(half)}
                >
                  {t(lang, "installmentHalf").replace("{amt}", peso(half))}
                </Button>
              ) : null}
            </div>
            {error ? (
              <p
                id="installment-error"
                role="alert"
                className="text-sm font-semibold text-destructive"
              >
                {error}
              </p>
            ) : (
              <p
                id="installment-note"
                className="text-xs font-medium text-muted-foreground"
              >
                {showSuggested
                  ? t(lang, "installmentSuggested").replace(
                      "{amt}",
                      peso(row.pay)
                    )
                  : t(lang, "installmentPendingNote").replace("{name}", toName)}
              </p>
            )}
          </Field>

          {showSuggested && !error ? (
            <p className="text-xs font-medium text-muted-foreground">
              {t(lang, "installmentPendingNote").replace("{name}", toName)}
            </p>
          ) : null}
        </div>

        <DrawerFooter>
          <Button
            type="button"
            size="cta"
            disabled={busy || !!error}
            onClick={submit}
          >
            {!invalid && !over
              ? t(lang, "installmentSubmit").replace("{amt}", peso(parsed))
              : t(lang, "payInstallment")}
          </Button>
          <Button
            type="button"
            size="cta"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t(lang, "cancel")}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
