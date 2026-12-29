"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { CameraIcon } from "lucide-react"

import { ExpenseFormSection } from "@/components/barkada/expense-form-section"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { t } from "@/lib/i18n"
import { DeferredImage } from "@/components/ui/deferred-image"
import { EXPENSE_PHOTO_CAP, type ExpensePhoto, type ExpensePhotoType, type Lang } from "@/lib/types"
import { cn } from "cn"

export function ExpensePhotoEditor({
  lang,
  photos,
  thumbId,
  selectedId,
  busy,
  onSelect,
  onChangeType,
  onSetThumb,
  onRemove,
  onTakePhoto,
  onUpload,
}: {
  lang: Lang
  photos: ExpensePhoto[]
  thumbId?: string
  selectedId: string
  busy: boolean
  onSelect: (id: string) => void
  onChangeType: (id: string, type: ExpensePhotoType) => void
  onSetThumb: (id: string) => void
  onRemove: (id: string) => void
  onTakePhoto: () => void
  onUpload: () => void
}) {
  const selected = photos.find((photo) => photo.id === selectedId) ?? photos[0]
  if (!selected) return null
  const atCap = photos.length >= EXPENSE_PHOTO_CAP

  return (
    <ExpenseFormSection className="gap-3">
      <div className="flex items-start gap-2">
        <DeferredImage src={selected.thumbUrl || selected.url} alt="" className="size-18 rounded-lg object-cover" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <ToggleGroup
            variant="outline"
            spacing={1}
            className="flex w-full"
            value={[selected.type === "receipt" ? "receipt" : "memory"]}
            onValueChange={(next) => {
              const picked = next[next.length - 1]
              if (picked === "memory" || picked === "receipt") onChangeType(selected.id, picked)
            }}
          >
            <ToggleGroupItem value="memory" className="min-h-10 flex-1 px-2 text-xs">
              {t(lang, "memoryPhoto")}
            </ToggleGroupItem>
            <ToggleGroupItem value="receipt" className="min-h-10 flex-1 px-2 text-xs">
              {t(lang, "receiptPhoto")}
            </ToggleGroupItem>
          </ToggleGroup>
          <div className="flex flex-wrap gap-2">
            {selected.id === thumbId ? (
              <p className="text-xs font-semibold text-muted-foreground">{t(lang, "thumbnailPhoto")}</p>
            ) : (
              <Button type="button" size="xs" variant="outline" onClick={() => onSetThumb(selected.id)}>
                {t(lang, "setThumbnail")}
              </Button>
            )}
            <Button type="button" size="xs" variant="ghost" onClick={() => onRemove(selected.id)}>
              <DesignIcon name="close" data-icon="inline-start" />
              {t(lang, "removePhoto")}
            </Button>
          </div>
        </div>
      </div>
      <div className="flex w-full gap-2 overflow-x-auto pb-1">
        {photos.map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onSelect(photo.id)}
            aria-label={t(lang, photo.type === "receipt" ? "receiptPhoto" : "memoryPhoto")}
            aria-pressed={photo.id === selected.id}
            data-photo-thumb={photo.id}
            className={cn(
              "relative size-14 shrink-0 overflow-hidden rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              photo.id === selected.id && "ring-2 ring-button-primary"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <DeferredImage src={photo.thumbUrl || photo.url} alt="" className="size-full object-cover" />
            {photo.id === thumbId ? (
              <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-0.5 text-2xs font-semibold text-white">
                {t(lang, "thumbnailPhoto")}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="flex w-full flex-col gap-2">
        <p className="text-sm font-semibold text-muted-foreground">{t(lang, "addMorePhotos")}</p>
        <div className="flex w-full flex-col gap-2">
          <Button type="button" variant="outline" size="touch" className="w-full" disabled={busy || atCap} onClick={onTakePhoto}>
            <CameraIcon data-icon="inline-start" />
            {t(lang, "takePhoto")}
          </Button>
          <Button type="button" variant="outline" size="touch" className="w-full" disabled={busy || atCap} onClick={onUpload}>
            <DesignIcon name="image" data-icon="inline-start" />
            {t(lang, "uploadPhoto")}
          </Button>
        </div>
      </div>
    </ExpenseFormSection>
  )
}
