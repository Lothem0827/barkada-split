import { cn } from "cn"

export function TallyMascot({
  className,
  size = 48,
}: {
  className?: string
  size?: 48 | 40
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-2xl bg-mascot-peach",
        size === 48 ? "size-12" : "size-10",
        className
      )}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/tally-mascot.png"
        alt=""
        className="absolute inset-0 size-full object-cover object-center"
      />
    </span>
  )
}
