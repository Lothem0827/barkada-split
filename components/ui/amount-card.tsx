"use client"

import type { ComponentProps, ReactNode } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"

function AmountCard({
  amount,
  label,
  src,
  onPhoto,
  photoLabel = "Add photo",
  showPhoto,
  children,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  amount: ReactNode
  label: string
  src?: string
  onPhoto?: () => void
  photoLabel?: string
  showPhoto?: boolean
  children?: ReactNode
}) {
  const photo = showPhoto ?? Boolean(onPhoto || src)
  return (
    <div
      data-slot="amount-card"
      className={cn(
        "flex w-full flex-col items-center justify-center gap-6",
        className
      )}
      {...props}
    >
      {photo ? (
        <button
          type="button"
          aria-label={photoLabel}
          onClick={onPhoto}
          className="relative size-20 overflow-hidden rounded-form-field bg-fill-focus-ring outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="size-full object-cover object-center" />
          ) : (
            <DesignIcon
              name="image"
              aria-hidden
              className="absolute inset-0 m-auto size-6 text-button-primary"
            />
          )}
          <span className="absolute right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-background">
            <DesignIcon name="plus" aria-hidden className="size-3 text-text-heading" />
          </span>
        </button>
      ) : null}
      <div className="flex flex-col items-center gap-1">
        <div className="font-sans text-5xl leading-none font-semibold tracking-tight text-brand-strong">
          {amount}
        </div>
        <p className="font-sans text-base leading-normal font-medium text-text-heading">
          {label}
        </p>
      </div>
      {children}
    </div>
  )
}

export { AmountCard }
