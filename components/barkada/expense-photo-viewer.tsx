"use client"

import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { t } from "@/lib/i18n"
import type { ExpensePhoto, Lang } from "@/lib/types"

export function ExpensePhotoViewer({
  photos,
  index,
  title,
  subtitle,
  lang,
  onClose,
  onIndexChange,
}: {
  photos: ExpensePhoto[]
  index: number
  title: string
  subtitle?: string
  lang: Lang
  onClose: () => void
  onIndexChange: (index: number) => void
}) {
  const photo = photos[index]
  if (!photo) return null
  const total = photos.length

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, "viewPhotos")}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/92 p-5 text-white"
      onClick={onClose}
    >
      <Button
        type="button"
        variant="outline"
        size="touch"
        className="absolute top-4 right-4"
        aria-label={t(lang, "closePhotos")}
        onClick={onClose}
      >
        <XIcon />
      </Button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={title} className="max-h-[75dvh] max-w-full object-contain" />
      <p className="mt-3 text-center text-base font-semibold">{title}</p>
      {subtitle ? <p className="text-sm opacity-80">{subtitle}</p> : null}
      <p className="mt-1 text-sm opacity-80">
        {t(lang, photo.type === "receipt" ? "receiptPhoto" : "memoryPhoto")}
        {total > 1 ? " · " + t(lang, "photoOf").replace("{n}", String(index + 1)).replace("{total}", String(total)) : ""}
      </p>
      {total > 1 ? (
        <div className="mt-4 flex items-center gap-3" onClick={(event) => event.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="touch"
            aria-label={t(lang, "prevPhoto")}
            onClick={() => onIndexChange((index - 1 + total) % total)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="touch"
            aria-label={t(lang, "nextPhoto")}
            onClick={() => onIndexChange((index + 1) % total)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
