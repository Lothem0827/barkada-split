import { DesignIcon } from "@/components/design-system/icons"
import { cn } from "cn"
import type { ButtonHTMLAttributes } from "react"

function ProfileMenuButton({
  initial,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  initial: string
}) {
  return (
    <button
      type={type}
      data-slot="profile-menu-button"
      className={cn(
        "inline-flex items-center justify-end gap-1 rounded-xl bg-background py-1 pr-2 pl-1 font-sans outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      {...props}
    >
      <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-button-primary text-sm leading-5 font-bold text-icon-light-fill">
        {initial}
      </span>
      <DesignIcon
        name="expandProfileMenu"
        size={16}
        className="size-4 shrink-0 text-icon-sub"
      />
    </button>
  )
}

export { ProfileMenuButton }
