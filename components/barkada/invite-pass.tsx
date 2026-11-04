import type { ReactNode } from "react"

import { cn } from "cn"

export function InvitePass({
  roomLabel,
  joinCode,
  qr,
  progressLabel,
  members,
  recipientLabel,
  recipients,
  className,
}: {
  roomLabel: string
  joinCode: string
  qr: ReactNode
  progressLabel: string
  members: { id: string; claimed: boolean }[]
  recipientLabel: string
  recipients: ReactNode
  className?: string
}) {
  return (
    <div className={cn("shadow-invite-pass flex w-full flex-col", className)}>
      <div className="relative aspect-square w-full">
        <img
          src="/invite/join-code-card.svg"
          alt=""
          width={386}
          height={386}
          className="pointer-events-none absolute inset-0 size-full"
          draggable={false}
        />
        <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 px-6">
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="text-sm font-medium text-muted-foreground">{roomLabel}</p>
            <p className="font-heading text-2xl font-bold tracking-code text-brand wrap-break-word">
              {joinCode}
            </p>
          </div>
          <div className="size-invite-qr text-brand">{qr}</div>
          <div className="flex flex-col items-center gap-3">
            <p className="text-base font-semibold text-muted-foreground">{progressLabel}</p>
            <div className="flex gap-2" aria-hidden>
              {members.map((member) => (
                <span
                  key={member.id}
                  className={cn(
                    "size-2.5 rounded-full",
                    member.claimed ? "bg-brand" : "bg-border"
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative aspect-invite-recipient w-full">
        <img
          src="/invite/invite-recipient-card.svg"
          alt=""
          width={386}
          height={250}
          className="pointer-events-none absolute inset-0 size-full"
          draggable={false}
        />
        <img
          src="/invite/pass-divider.svg"
          alt=""
          width={322}
          height={4}
          className="pointer-events-none absolute top-0 right-8 left-8 h-1 w-auto"
          draggable={false}
        />
        <div className="relative z-10 flex h-full flex-col gap-4 px-8 py-12">
          <p className="text-base font-semibold text-muted-foreground">{recipientLabel}</p>
          <div className="flex flex-wrap content-center gap-2">{recipients}</div>
        </div>
      </div>
    </div>
  )
}
