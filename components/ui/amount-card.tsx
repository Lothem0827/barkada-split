"use client"

import type { ComponentProps, ReactNode } from "react"

import { DesignIcon } from "@/components/design-system/icons"
import { Amount } from "@/components/ui/amount"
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
          className="relative flex size-photo-button shrink-0 items-center justify-center rounded-4xl bg-fill-brand-muted outline-4 -outline-offset-4 outline-white focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt=""
              className="size-full rounded-4xl object-cover object-center"
            />
          ) : (
            <DesignIcon
              name="image"
              aria-hidden
              className="size-6 text-brand-strong"
            />
          )}
          <span className="absolute right-0 bottom-0 flex size-6 items-center justify-center rounded-full bg-white">
            <DesignIcon
              name="plus"
              aria-hidden
              className="size-3.5 text-icon-dark-fill"
            />
          </span>
        </button>
      ) : null}
      <div className="flex flex-col items-center gap-3">
        <Amount tone="primary">{amount}</Amount>
        <p className="font-sans text-base leading-normal font-medium text-text-heading">
          {label}
        </p>
      </div>
      {children}
    </div>
  )
}

export { AmountCard }
