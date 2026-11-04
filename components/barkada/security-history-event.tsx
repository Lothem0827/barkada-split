import { cn } from "cn"

export function SecurityHistoryEvent({
  title,
  description,
  timestamp,
  className,
}: {
  title: string
  description: string
  timestamp: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="text-sm font-bold text-foreground">{title}</p>
      {description ? (
        <p className="text-sm text-muted-foreground">{description}</p>
      ) : null}
      <p className="text-sm text-muted-foreground">{timestamp}</p>
    </div>
  )
}
