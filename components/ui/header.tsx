import type { ComponentProps, ReactNode } from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { DesignIcon } from "@/components/design-system/icons"
import { TripCodeBadge } from "@/components/ui/trip-code-badge"
import { cn } from "cn"

const headerVariants = cva("flex w-full justify-between p-4", {
  variants: {
    variant: {
      center: "items-center",
      left: "items-start",
    },
  },
  defaultVariants: {
    variant: "center",
  },
})

type HeaderProps = Omit<ComponentProps<"header">, "title"> &
  VariantProps<typeof headerVariants> & {
    title: string
    code?: string
    subtitle?: string
    left?: ReactNode
    right?: ReactNode
  }

function HeaderSlot({ children }: { children?: ReactNode }) {
  return children ?? <span className="size-10 shrink-0" aria-hidden />
}

function Header({
  title,
  code,
  subtitle,
  left,
  right,
  variant = "center",
  className,
  ...props
}: HeaderProps) {
  const isLeft = variant === "left"
  const meta = isLeft ? (
    subtitle ? (
      <p className="w-full font-sans text-base leading-6 font-normal wrap-break-word text-text-subtitle">
        {subtitle}
      </p>
    ) : null
  ) : code ? (
    <TripCodeBadge variant="dark" text={code} icon={<DesignIcon name="link" />} />
  ) : null

  return (
    <header
      data-slot="header"
      data-variant={variant}
      className={cn(headerVariants({ variant, className }))}
      {...props}
    >
      {isLeft ? null : <HeaderSlot>{left}</HeaderSlot>}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-center",
          isLeft ? "items-start gap-1.5 px-2" : "items-center gap-1"
        )}
      >
        <h1
          className={cn(
            "w-full font-sans font-medium wrap-break-word text-text-heading",
            isLeft ? "text-xl leading-7" : "text-center text-lg leading-normal"
          )}
        >
          {title}
        </h1>
        {meta}
      </div>
      {isLeft ? right : <HeaderSlot>{right}</HeaderSlot>}
    </header>
  )
}

export { Header, headerVariants }
