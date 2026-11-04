import { Switch } from "@/components/ui/switch"
import { cn } from "cn"

export function PreferenceSwitchRow({
  title,
  description,
  checked,
  onCheckedChange,
  className,
}: {
  title: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-2xl bg-muted p-4",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-base font-bold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}
