import { Section, StateRow } from "@/components/design-system/section"

const SEMANTIC = [
  "bg-background",
  "bg-foreground",
  "bg-surface",
  "bg-card",
  "bg-popover",
  "bg-primary",
  "bg-secondary",
  "bg-muted",
  "bg-accent",
  "bg-destructive",
  "bg-border",
  "bg-input",
  "bg-ring",
] as const

const PRODUCT = [
  "bg-brand",
  "bg-brand-muted",
  "bg-success",
  "bg-owe",
  "bg-owed",
  "bg-meter",
  "bg-meter-soft",
  "bg-l0",
  "bg-l1",
  "bg-l2",
  "bg-l3",
  "bg-l4",
  "bg-paper",
  "bg-paper-ink",
  "bg-paper-line",
] as const

const RADII = [
  "rounded-sm",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "rounded-2xl",
  "rounded-3xl",
  "rounded-4xl",
] as const

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <div className="flex w-20 flex-col gap-1">
      <div className={`size-12 rounded-lg border border-border ${className}`} />
      <span className="text-2xs leading-tight break-all text-muted-foreground">{label}</span>
    </div>
  )
}

export function TokensPanel() {
  return (
    <Section id="tokens" title="Tokens" description="From app/globals.css @theme">
      <StateRow label="Semantic colors" className="items-start">
        {SEMANTIC.map((token) => (
          <Swatch key={token} className={token} label={token.replace("bg-", "")} />
        ))}
      </StateRow>
      <StateRow label="Product colors" className="items-start">
        {PRODUCT.map((token) => (
          <Swatch key={token} className={token} label={token.replace("bg-", "")} />
        ))}
      </StateRow>
      <StateRow label="Typography" className="flex-col items-stretch">
        <p className="text-2xs">text-2xs — The quick brown fox</p>
        <p className="text-xs">text-xs — The quick brown fox</p>
        <p className="text-sm">text-sm — The quick brown fox</p>
        <p className="text-base">text-base — The quick brown fox</p>
        <p className="text-lg">text-lg — The quick brown fox</p>
        <p className="text-xl">text-xl — The quick brown fox</p>
        <p className="text-2xl">text-2xl — The quick brown fox</p>
        <p className="font-heading text-welcome">text-welcome + font-heading</p>
        <p className="font-mono tracking-code text-sm">tracking-code · SIAR-26</p>
      </StateRow>
      <StateRow label="Radius" className="items-end">
        {RADII.map((token) => (
          <div key={token} className="flex flex-col items-center gap-1">
            <div className={`size-12 border border-foreground/30 bg-card ${token}`} />
            <span className="text-2xs text-muted-foreground">{token.replace("rounded-", "")}</span>
          </div>
        ))}
      </StateRow>
    </Section>
  )
}
