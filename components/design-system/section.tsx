import type { ReactNode } from "react"

import { cn } from "cn"

/** "SelectChip" / "trip code badge" → "Select Chip" / "Trip Code Badge". */
export function titleCaseHeading(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[A-Za-z0-9]+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
}

/** Hover label for design-system demos — shows usage name like `<TallyBadge>`. */
export function Sample({
  name,
  children,
  className,
}: {
  name: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("group/sample relative inline-flex max-w-full", className)}>
      <span
        aria-hidden
        className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 font-mono text-2xs text-background opacity-0 transition-opacity group-hover/sample:opacity-100"
      >
        {`<${name}>`}
      </span>
      {children}
    </div>
  )
}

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
        <h2 className="font-heading text-lg font-semibold">{titleCaseHeading(title)}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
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

/** First row for stateful components — live click/toggle demo before static variants. */
export function InteractiveRow({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <StateRow label="interactive" className={className}>
      {children}
    </StateRow>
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
    <div className={cn("rounded-xl border bg-background", className)}>
      {title ? (
        <p className="border-b px-3 py-1.5 text-2xs font-medium tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
      ) : null}
      <div className="p-3">{children}</div>
    </div>
  )
}
