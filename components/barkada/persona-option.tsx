import { SettingsOptionChip } from "@/components/barkada/settings-option-chip"

export function PersonaOption({
  label,
  selected = false,
  onClick,
  className,
}: {
  label: string
  selected?: boolean
  onClick?: () => void
  className?: string
}) {
  return (
    <SettingsOptionChip
      label={label}
      selected={selected}
      onClick={onClick}
      className={className}
    />
  )
}
