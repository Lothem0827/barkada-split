import type { ReactNode } from "react"
import { cn } from "cn"

export function PreferenceSection({
  title,
  action,
  children,
  className,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("flex w-full min-w-0 flex-col items-stretch", className)}>
      <div className="flex items-center justify-between px-2 py-4">
        <p className="text-base font-semibold text-muted-foreground">{title}</p>
        {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </section>
  )
}
