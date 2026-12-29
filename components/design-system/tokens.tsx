import { Section, StateRow } from "@/components/design-system/section"

type FigmaColorToken = {
  name: string
  mappedTo: string
  previewClassName: string
}

const FIGMA_COLOR_GROUPS = [
  {
    label: "Container",
    items: [
      {
        name: "Container/color-bg-fill-neutral",
        mappedTo: "bg-surface-neutral",
        previewClassName: "bg-surface-neutral",
      },
      {
        name: "Container/color-surface-bg-gray",
        mappedTo: "bg-surface-neutral",
        previewClassName: "bg-surface-neutral",
      },
      {
        name: "Container/color-surface-bg-white",
        mappedTo: "bg-background",
        previewClassName: "bg-background",
      },
      {
        name: "Container/color-card-bg-fill",
        mappedTo: "bg-card",
        previewClassName: "bg-card",
      },
    ],
  },
  {
    label: "Icon",
    items: [
      {
        name: "Icon/color-icon-error",
        mappedTo: "text-icon-error",
        previewClassName: "bg-icon-error",
      },
      {
        name: "Icon/color-icon-brand",
        mappedTo: "text-brand-strong",
        previewClassName: "bg-brand-strong",
      },
      {
        name: "Icon/color-icon-dark-fill",
        mappedTo: "text-icon-dark-fill",
        previewClassName: "bg-icon-dark-fill",
      },
      {
        name: "Icon/color-icon-light-fill",
        mappedTo: "text-icon-light-fill",
        previewClassName: "bg-icon-light-fill",
      },
      {
        name: "Icon/color-icon-sub",
        mappedTo: "text-icon-sub",
        previewClassName: "bg-icon-sub",
      },
    ],
  },
  {
    label: "Alert",
    items: [
      {
        name: "Alert/Stroke/color-alert-stroke-success",
        mappedTo: "border-alert-success-border",
        previewClassName: "bg-alert-success-border",
      },
      {
        name: "Alert/bg/color-bg-alert-success",
        mappedTo: "bg-alert-success",
        previewClassName: "bg-alert-success",
      },
      {
        name: "Alert/bg/color-bg-alert-error",
        mappedTo: "bg-alert-error",
        previewClassName: "bg-alert-error",
      },
      {
        name: "Alert/bg/color-bg-alert-warning",
        mappedTo: "bg-alert-warning",
        previewClassName: "bg-alert-warning",
      },
      {
        name: "Alert/bg/color-bg-alert-neutral",
        mappedTo: "bg-surface-neutral",
        previewClassName: "bg-surface-neutral",
      },
      {
        name: "Alert/text/color-alert-text-error",
        mappedTo: "text-alert-error-foreground",
        previewClassName: "bg-alert-error-foreground",
      },
      {
        name: "Alert/text/color-alert-text-warning",
        mappedTo: "text-alert-warning-foreground",
        previewClassName: "bg-alert-warning-foreground",
      },
      {
        name: "Alert/text/color-alert-text-neutral",
        mappedTo: "text-alert-neutral-foreground",
        previewClassName: "bg-alert-neutral-foreground",
      },
      {
        name: "Alert/text/color-alert-text-success",
        mappedTo: "text-alert-success-foreground",
        previewClassName: "bg-alert-success-foreground",
      },
    ],
  },
  {
    label: "Button",
    items: [
      {
        name: "Button/color-button-link",
        mappedTo: "text-brand-strong",
        previewClassName: "bg-brand-strong",
      },
      {
        name: "Button/color-button-primary",
        mappedTo: "bg-button-primary",
        previewClassName: "bg-button-primary",
      },
      {
        name: "Button/color-button-secondary",
        mappedTo: "bg-icon-dark-fill",
        previewClassName: "bg-icon-dark-fill",
      },
      {
        name: "Button/color-button-error",
        mappedTo: "bg-destructive-strong",
        previewClassName: "bg-destructive-strong",
      },
      {
        name: "Button/color-button-neutral",
        mappedTo: "bg-surface-neutral",
        previewClassName: "bg-surface-neutral",
      },
    ],
  },
  {
    label: "Text",
    items: [
      {
        name: "Text/color-text-error",
        mappedTo: "text-destructive-strong",
        previewClassName: "bg-destructive-strong",
      },
      {
        name: "Text/color-text-error-muted",
        mappedTo: "text-text-error-muted",
        previewClassName: "bg-text-error-muted",
      },
      {
        name: "Text/color-text-light",
        mappedTo: "text-icon-light-fill",
        previewClassName: "bg-icon-light-fill",
      },
      {
        name: "Text/color-text-brand",
        mappedTo: "text-brand-strong",
        previewClassName: "bg-brand-strong",
      },
      {
        name: "Text/color-text-heading",
        mappedTo: "text-text-heading",
        previewClassName: "bg-text-heading",
      },
      {
        name: "Text/color-text-subtitle",
        mappedTo: "text-text-subtitle",
        previewClassName: "bg-text-subtitle",
      },
      {
        name: "Text/color-text-muted",
        mappedTo: "text-text-muted",
        previewClassName: "bg-text-muted",
      },
    ],
  },
  {
    label: "Divider",
    items: [
      {
        name: "Divider/color-divider-stroke-dark",
        mappedTo: "border-icon-dark-fill",
        previewClassName: "bg-icon-dark-fill",
      },
      {
        name: "Divider/color-divider-stroke-light",
        mappedTo: "border-divider-light",
        previewClassName: "bg-divider-light",
      },
    ],
  },
] satisfies Array<{ label: string; items: FigmaColorToken[] }>

function FigmaColorSwatch({ mappedTo, previewClassName }: FigmaColorToken) {
  return (
    <div className="flex w-24 flex-col gap-1">
      <div className={`size-20 rounded-lg border border-border ${previewClassName}`} />
      <span className="font-mono text-2xs leading-tight break-all text-muted-foreground">
        {mappedTo}
      </span>
    </div>
  )
}

export function TokensPanel() {
  return (
    <Section id="tokens" title="Colors">
      {FIGMA_COLOR_GROUPS.map((group) => (
        <StateRow key={group.label} label={group.label} className="items-start">
          {group.items.map((token) => (
            <FigmaColorSwatch key={token.name} {...token} />
          ))}
        </StateRow>
      ))}
    </Section>
  )
}

export function FontsPanel() {
  return (
    <Section id="fonts" title="Fonts">
      <StateRow label="Sans" className="flex-col items-stretch">
        <p className="font-sans text-2xl">Geist — The quick brown fox</p>
        <p className="font-mono text-2xs text-muted-foreground">font-sans</p>
      </StateRow>
      <StateRow label="Mono" className="flex-col items-stretch">
        <p className="font-mono text-2xl">Geist Mono — 0123456789</p>
        <p className="font-mono text-2xs text-muted-foreground">font-mono</p>
      </StateRow>
      <StateRow label="Display" className="flex-col items-stretch">
        <p className="font-display text-2xl font-semibold">Geist Sans — The quick brown fox</p>
        <p className="font-mono text-2xs text-muted-foreground">font-display</p>
      </StateRow>
    </Section>
  )
}
