"use client"

import { type ComponentProps, useEffect, useRef, useState } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"

const DEFAULT_MAX_LENGTH = 20
const SAVE_DELAY_MS = 600

function ExpenseDescriptionField({
  value: valueProp,
  defaultValue = "",
  placeholder = "Add description",
  maxLength = DEFAULT_MAX_LENGTH,
  onSave,
  onChange,
  onClear,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  value?: string
  defaultValue?: string
  placeholder?: string
  maxLength?: number
  onSave?: (value: string) => void
  onChange?: (value: string) => void
  onClear?: () => void
}) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  const [savedValue, setSavedValue] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const saveTimer = useRef<number | null>(null)
  const value = valueProp ?? uncontrolled
  const filled = value.length > 0
  const saved = savedValue !== null && savedValue === value
  const expanded = filled && !saved

  useEffect(
    () => () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current)
    },
    []
  )

  function setValue(next: string) {
    if (valueProp === undefined) setUncontrolled(next)
    onChange?.(next)
  }

  function handleSave() {
    if (!filled || saving) return
    onSave?.(value)
    setSaving(true)
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null
      setSaving(false)
      setSavedValue(value)
    }, SAVE_DELAY_MS)
  }

  function handleClear() {
    setSavedValue(null)
    setValue("")
    onClear?.()
  }

  return (
    <div
      data-slot="expense-description-field"
      data-state={saved ? "saved" : filled ? "editing" : "placeholder"}
      className={cn(
        "flex w-full transition-all duration-200 ease-out motion-reduce:transition-none",
        expanded
          ? "flex-col items-start gap-4 rounded-form-field p-4 ring-2 ring-fill-focus-ring outline-1 -outline-offset-1 outline-stroke-selection"
          : "items-center gap-3 rounded-form-field-compact border border-field-stroke bg-fill-subtle p-4",
        saved && "justify-between",
        className
      )}
      {...props}
    >
      {saved ? (
        <>
          <span className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 font-sans text-base leading-6 font-bold text-brand-strong">
              Aa
            </span>
            <span className="min-w-0 truncate font-sans text-base leading-normal font-medium text-text-heading">
              {value}
            </span>
          </span>
          <button
            type="button"
            aria-label="Clear description"
            onClick={handleClear}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] motion-reduce:active:scale-100"
          >
            <DesignIcon name="close" className="size-4 text-icon-sub" />
          </button>
        </>
      ) : expanded ? (
        <>
          <div className="flex w-full items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <span className="shrink-0 font-sans text-base leading-6 font-bold text-brand-strong">
                Aa
              </span>
              <span className="font-sans text-base leading-normal font-medium text-text-heading">
                What is it?
              </span>
            </span>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              aria-busy={saving}
              className={cn(
                "inline-flex h-6 shrink-0 items-center justify-center rounded-full border border-stroke-focus bg-fill-brand-muted font-sans text-xs leading-snug font-semibold text-brand-strong outline-none transition-[width,background-color] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none motion-reduce:active:scale-100",
                saving ? "w-6" : "px-2"
              )}
            >
              {saving ? (
                <>
                  <span
                    aria-hidden
                    className="size-3.5 animate-spin rounded-full border-2 border-stroke-focus border-t-transparent motion-reduce:animate-none"
                  />
                  <span className="sr-only">Saving</span>
                </>
              ) : (
                "Save"
              )}
            </button>
          </div>
          <input
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            readOnly={saving}
            aria-label="Expense description"
            onChange={(event) => {
              setSavedValue(null)
              setValue(event.target.value)
            }}
            className="w-full min-w-0 flex-1 bg-transparent font-sans text-lg leading-normal font-medium text-text-subtitle outline-none placeholder:text-text-subtitle"
          />
          <div className="flex w-full flex-col items-end gap-1">
            <span className="font-sans text-right text-xs leading-snug font-normal text-text-subtitle">
              {value.length}/{maxLength}
            </span>
            <div className="flex h-2 w-21 items-start gap-1">
              <div
                className="h-full basis-0 rounded-md bg-meter-brand transition-[flex-grow] duration-200"
                style={{ flexGrow: value.length }}
              />
              <div
                className="h-full basis-0 rounded-md bg-meter-track transition-[flex-grow] duration-200"
                style={{ flexGrow: maxLength - value.length }}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <span className="shrink-0 font-sans text-base leading-6 font-bold text-brand-strong">
            Aa
          </span>
          <input
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            aria-label="Expense description"
            onChange={(event) => {
              setSavedValue(null)
              setValue(event.target.value)
            }}
            className="min-w-0 flex-1 bg-transparent font-sans text-base leading-normal font-medium text-text-subtitle outline-none placeholder:text-text-subtitle"
          />
        </>
      )}
    </div>
  )
}

export { ExpenseDescriptionField }
