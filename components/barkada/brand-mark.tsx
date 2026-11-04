import { cn } from "cn"

export function GcashMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local brand SVG mark
    <img src="/brand/gcash.svg" alt="" width={14} height={14} className={cn("size-3.5 shrink-0", className)} />
  )
}

export function GoogleMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local brand SVG mark
    <img src="/brand/google.svg" alt="" width={14} height={14} className={cn("size-3.5 shrink-0", className)} />
  )
}
