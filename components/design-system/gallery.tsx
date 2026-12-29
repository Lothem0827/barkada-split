"use client"

import { ActiveFilterPanel } from "@/components/design-system/active-filter"
import { AlertPanel } from "@/components/design-system/alert"
import { AmountPanel } from "@/components/design-system/amount"
import { AmountDisplayPanel } from "@/components/design-system/amount-display"
import { AvatarsPanel } from "@/components/design-system/avatars"
import { BalanceHeroPanel } from "@/components/design-system/balance-hero"
import { BalanceReminderBannerPanel } from "@/components/design-system/balance-reminder-banner"
import { BadgesPanel } from "@/components/design-system/badges"
import { ButtonsPanel } from "@/components/design-system/buttons"
import { BalanceSummaryGallery } from "@/components/design-system/balance-summary-panel"
import { CardPanel } from "@/components/design-system/card"
import { DetailsAccordionPanel } from "@/components/design-system/details-accordion"
import { DrawerPanel } from "@/components/design-system/drawer"
import { DropdownSelectPanel } from "@/components/design-system/dropdown-select"
import { EmptyPanel } from "@/components/design-system/empty"
import { ExpenseDescriptionFieldPanel } from "@/components/design-system/expense-description-field"
import { ExpenseItemsCardPanel } from "@/components/design-system/expense-items-card"
import { ExpenseSummaryRowPanel } from "@/components/design-system/expense-summary-row"
import { ExpenseTicketPanel } from "@/components/design-system/expense-ticket"
import { FormControlsPanel } from "@/components/design-system/form-controls"
import { HeaderPanel } from "@/components/design-system/header"
import { ItemListCardPanel } from "@/components/design-system/item-list-card"
import { MemberCountBadgePanel } from "@/components/design-system/member-count-badge"
import { OdometerAmountPanel } from "@/components/design-system/odometer-amount"
import { DESIGN_ICONS, DesignIcon } from "@/components/design-system/icons"
import { PaymentDirectionIndicatorPanel } from "@/components/design-system/payment-direction-indicator"
import { PendingMembersBannerPanel } from "@/components/design-system/pending-members-banner"
import { ProfileMenuPanel } from "@/components/design-system/profile-menu"
import { QuickActionBannerPanel } from "@/components/design-system/quick-action-banner"
import { Sample, titleCaseHeading } from "@/components/design-system/section"
import { SectionHeaderLabelPanel } from "@/components/design-system/section-header-label"
import { SelectChipPanel } from "@/components/design-system/select-chip"
import { SelectPanel } from "@/components/design-system/select"
import { SelectionControlsPanel } from "@/components/design-system/selection-controls"
import { SeparatorPanel } from "@/components/design-system/separator"
import { TabsPanel } from "@/components/design-system/tabs"
import { ToastPanel } from "@/components/design-system/toast"
import { FontsPanel, TokensPanel } from "@/components/design-system/tokens"
import { TripCardPanel } from "@/components/design-system/trip-card"
import { TripCodeBadgePanel } from "@/components/design-system/trip-code-badge"
import { TripTabsPanel } from "@/components/design-system/trip-tabs"

const NAV = [
  { href: "#tokens", label: "Colors" },
  { href: "#fonts", label: "Fonts" },
  { href: "#icons", label: "Icons" },
  { href: "#button", label: "Button" },
  { href: "#badge", label: "Badge" },
  { href: "#avatar", label: "Avatar" },
  { href: "#checkbox-switch-toggle", label: "Checkbox · Switch · Toggle" },
  { href: "#input-field", label: "Input · Textarea · Field · Label" },
  { href: "#expense-description-field", label: "Expense description field" },
  { href: "#select", label: "Select" },
  { href: "#dropdown-select", label: "Dropdown select" },
  { href: "#select-chip", label: "Select chip" },
  { href: "#active-filter", label: "Active filter" },
  { href: "#details-accordion", label: "Details accordion" },
  { href: "#alert", label: "Alert" },
  { href: "#card", label: "Card" },
  { href: "#empty", label: "Empty" },
  { href: "#drawer", label: "Drawer" },
  { href: "#tabs", label: "Tabs" },
  { href: "#toast", label: "Toast" },
  { href: "#separator", label: "Separator" },
  { href: "#amount", label: "Amount" },
  { href: "#amount-display", label: "Amount display" },
  { href: "#odometer-amount", label: "Odometer amount" },
  { href: "#payment-direction-indicator", label: "Payment direction indicator" },
  { href: "#expense-summary-row", label: "Expense summary row" },
  { href: "#expense-ticket", label: "Expense ticket" },
  { href: "#expense-items-card", label: "Expense items card" },
  { href: "#item-list-card", label: "Item list card" },
  { href: "#trip-code-badge", label: "Trip code badge" },
  { href: "#trip-card", label: "Trip card" },
  { href: "#header", label: "Header" },
  { href: "#section-header-label", label: "Section header label" },
  { href: "#profile-menu", label: "Profile menu" },
  { href: "#trip-tabs", label: "Trip tabs" },
  { href: "#pending-members-banner", label: "Pending members banner" },
  { href: "#balance-reminder-banner", label: "Balance reminder banner" },
  { href: "#member-count-badge", label: "Member count badge" },
  { href: "#quick-action-banner", label: "Quick action banner" },
  { href: "#balance-hero", label: "Balance hero" },
  { href: "#balance-summary-panel", label: "Balance summary" },
] as const

export function DesignSystemGallery() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto grid min-h-dvh w-full max-w-[1280px] gap-12 px-8 py-16 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-12">
        <aside className="lg:sticky lg:top-16 lg:self-start">
          <p className="mb-6 text-xs font-semibold tracking-[0.22em] text-muted-foreground uppercase">
            Design System
          </p>
          <nav className="space-y-1">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="block rounded-full px-4 py-2 text-sm font-semibold text-text-heading hover:bg-surface-neutral"
              >
                {titleCaseHeading(item.label)}
              </a>
            ))}
          </nav>
        </aside>

        <div className="space-y-8">
          <TokensPanel />
          <FontsPanel />
          <section id="icons" className="space-y-8">
            <h1 className="font-heading text-2xl font-semibold text-foreground">
              Icons
            </h1>

            <div className="grid w-full grid-cols-4 justify-items-center gap-x-10 gap-y-12 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12">
              {DESIGN_ICONS.map((icon) => (
                <Sample key={icon.name} name="DesignIcon">
                  <div className="flex size-10 items-center justify-center">
                    <DesignIcon name={icon.name} size={26} />
                  </div>
                </Sample>
              ))}
            </div>
          </section>
          <ButtonsPanel />
          <BadgesPanel />
          <AvatarsPanel />
          <SelectionControlsPanel />
          <FormControlsPanel />
          <ExpenseDescriptionFieldPanel />
          <SelectPanel />
          <DropdownSelectPanel />
          <SelectChipPanel />
          <ActiveFilterPanel />
          <DetailsAccordionPanel />
          <AlertPanel />
          <CardPanel />
          <EmptyPanel />
          <DrawerPanel />
          <TabsPanel />
          <ToastPanel />
          <SeparatorPanel />
          <AmountPanel />
          <AmountDisplayPanel />
          <OdometerAmountPanel />
          <PaymentDirectionIndicatorPanel />
          <ExpenseSummaryRowPanel />
          <ExpenseTicketPanel />
          <ExpenseItemsCardPanel />
          <ItemListCardPanel />
          <TripCodeBadgePanel />
          <TripCardPanel />
          <HeaderPanel />
          <SectionHeaderLabelPanel />
          <ProfileMenuPanel />
          <TripTabsPanel />
          <PendingMembersBannerPanel />
          <BalanceReminderBannerPanel />
          <MemberCountBadgePanel />
          <QuickActionBannerPanel />
          <BalanceHeroPanel />
          <BalanceSummaryGallery />
        </div>
      </main>
    </div>
  )
}
