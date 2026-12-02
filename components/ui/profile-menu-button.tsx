import { cn } from "cn"
import type { ButtonHTMLAttributes } from "react"

function ExpandProfileMenuIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={16}
      height={16}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M4 6.667L8 10.667L12 6.667"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.778"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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
      <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-button-primary text-sm leading-5 font-extrabold text-icon-light-fill">
        {initial}
      </span>
      <ExpandProfileMenuIcon className="size-4 shrink-0 text-icon-sub" />
    </button>
  )
}

export { ProfileMenuButton }
