import type { ReactNode } from "react"

import { cn } from "cn"

export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-20 flex flex-col gap-3">
      <div>
        <h2 className="font-heading text-lg font-semibold">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-muted px-4 py-3">{children}</div>
    </section>
  )
}

export function StateRow({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-2xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <div className={cn("flex flex-wrap items-center gap-2", className)}>{children}</div>
    </div>
  )
}

export function PreviewFrame({
  title,
  children,
  className,
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("overflow-hidden rounded-xl border bg-background", className)}>
      {title ? (
        <p className="border-b px-3 py-1.5 text-2xs font-medium tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
      ) : null}
      <div className="p-3">{children}</div>
    </div>
  )
}
