"use client"

import { BarkadaGallery } from "@/components/design-system/barkada-gallery"
import { TokensPanel } from "@/components/design-system/tokens"
import { UiGallery } from "@/components/design-system/ui-gallery"

const TOC = [
  { href: "#tokens", label: "Tokens" },
  { href: "#button", label: "Button" },
  { href: "#badge", label: "Badge" },
  { href: "#alert", label: "Alert" },
  { href: "#avatar", label: "Avatar" },
  { href: "#card", label: "Card" },
  { href: "#checkbox-switch-toggle", label: "Checkbox / Switch" },
  { href: "#input-field", label: "Input / Field" },
  { href: "#input-group", label: "InputGroup" },
  { href: "#select", label: "Select" },
  { href: "#tabs", label: "Tabs" },
  { href: "#item", label: "Item" },
  { href: "#empty", label: "Empty" },
  { href: "#progress", label: "Progress" },
  { href: "#separator", label: "Separator" },
  { href: "#drawer-dialog", label: "Drawer / Dialog" },
  { href: "#toast", label: "Toast" },
  { href: "#barkada-atoms", label: "Barkada atoms" },
  { href: "#barkada-views", label: "Barkada views" },
  { href: "#barkada-sheets", label: "Sheets" },
] as const

export function DesignSystemGallery() {
  return (
    <div className="min-h-dvh bg-surface text-foreground">
      <header className="sticky top-0 z-20 border-b bg-background/95 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur">
        <div className="mx-auto flex max-w-[560px] flex-col gap-2 px-4 py-3">
          <div>
            <p className="text-2xs font-medium tracking-wide text-muted-foreground uppercase">
              Dev only · press D for theme
            </p>
            <h1 className="font-heading text-welcome font-semibold">Design system</h1>
          </div>
          <nav className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
            {TOC.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex max-w-[560px] flex-col gap-8 px-4 py-6 pb-[max(4rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-muted-foreground">
          Store-backed barkada samples use your local Zustand persist. Opening sheets can mutate demo
          data the same way the app does.
        </p>
        <TokensPanel />
        <UiGallery />
        <BarkadaGallery />
      </main>
    </div>
  )
}
