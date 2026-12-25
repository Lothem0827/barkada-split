"use client"

import { ActionsDockPanel } from "@/components/design-system/actions-dock"
import { AdmissionExpenseCardPanel } from "@/components/design-system/admission-expense-card"
import { AmountCardPanel } from "@/components/design-system/amount-card"
import { AmountHeroInnerPanel } from "@/components/design-system/amount-hero-inner"
import { ExpenseFieldPanel } from "@/components/design-system/expense-field"
import { ExpenseSummarySheetPanel } from "@/components/design-system/expense-summary-sheet"
import { MemberAmountRowPanel } from "@/components/design-system/member-amount-row"
import { AmountDisplayPanel } from "@/components/design-system/amount-display"
import { AvatarsPanel } from "@/components/design-system/avatars"
import { BalanceReminderBannerPanel } from "@/components/design-system/balance-reminder-banner"
import { BadgesPanel } from "@/components/design-system/badges"
import { ButtonsPanel } from "@/components/design-system/buttons"
import { ChipIconButtonPanel } from "@/components/design-system/chip-icon-button"
import { BalanceSummaryGallery } from "@/components/design-system/balance-summary-panel"
import { BottomNavigationBarPanel } from "@/components/design-system/bottom-navigation-bar"
import { DetailsAccordionPanel } from "@/components/design-system/details-accordion"
import { DropdownSelectPanel } from "@/components/design-system/dropdown-select"
import { ExpenseItemsCardPanel } from "@/components/design-system/expense-items-card"
import { ExpenseRowPanel } from "@/components/design-system/expense-row"
import { ExpenseSummaryRowPanel } from "@/components/design-system/expense-summary-row"
import { HeaderPanel } from "@/components/design-system/header"
import { ItemListCardPanel } from "@/components/design-system/item-list-card"
import { MemberCountBadgePanel } from "@/components/design-system/member-count-badge"
import { NotificationRowPanel } from "@/components/design-system/notification-row"
import { DESIGN_ICONS, DesignIcon } from "@/components/design-system/icons"
import { PaymentDirectionIndicatorPanel } from "@/components/design-system/payment-direction-indicator"
import { PendingMembersBannerPanel } from "@/components/design-system/pending-members-banner"
import { ProfileMenuPanel } from "@/components/design-system/profile-menu"
import { QuickActionBannerPanel } from "@/components/design-system/quick-action-banner"
import { Sample, titleCaseHeading } from "@/components/design-system/section"
import { SeeAllButtonPanel } from "@/components/design-system/see-all-button"
import { SectionHeaderLabelPanel } from "@/components/design-system/section-header-label"
import { SelectChipPanel } from "@/components/design-system/select-chip"
import { GreetingBlockPanel } from "@/components/design-system/greeting-block"
import { FontsPanel, TokensPanel } from "@/components/design-system/tokens"
import { TripArcPanel } from "@/components/design-system/trip-arc"
import { TripCardPanel } from "@/components/design-system/trip-card"
import { TripCodeBadgePanel } from "@/components/design-system/trip-code-badge"
import { TripTabsPanel } from "@/components/design-system/trip-tabs"

const NAV = [
  { href: "#tokens", label: "Colors" },
  { href: "#fonts", label: "Fonts" },
  { href: "#icons", label: "Icons" },
  { href: "#button", label: "Button" },
  { href: "#chip-icon-button", label: "Chip icon button" },
  { href: "#badge", label: "Badge" },
  { href: "#avatar", label: "Avatar" },
  { href: "#greeting-block", label: "Greeting block" },
  { href: "#amount-display", label: "Amount display" },
  { href: "#payment-direction-indicator", label: "Payment direction indicator" },
  { href: "#admission-expense-card", label: "Admission expense card" },
  { href: "#expense-row", label: "Expense row" },
  { href: "#expense-field", label: "Expense field" },
  { href: "#amount-card", label: "Amount card" },
  { href: "#member-amount-row", label: "Member amount row" },
  { href: "#expense-summary-sheet", label: "Expense summary sheet" },
  { href: "#expense-summary-row", label: "Expense summary row" },
  { href: "#expense-items-card", label: "Expense items card" },
  { href: "#item-list-card", label: "Item list card" },
  { href: "#select-chip", label: "Select chip" },
  { href: "#trip-code-badge", label: "Trip code badge" },
  { href: "#trip-arc", label: "Trip arc" },
  { href: "#trip-card", label: "Trip card" },
  { href: "#notification-row", label: "Notification row" },
  { href: "#details-accordion", label: "Details accordion" },
  { href: "#header", label: "Header" },
  { href: "#see-all-button", label: "See all button" },
  { href: "#section-header-label", label: "Section header label" },
  { href: "#profile-menu", label: "Profile menu" },
  { href: "#trip-tabs", label: "Trip tabs" },
  { href: "#bottom-navigation-bar", label: "Bottom navigation bar" },
  { href: "#actions-dock", label: "Actions dock" },
  { href: "#pending-members-banner", label: "Pending members banner" },
  { href: "#balance-reminder-banner", label: "Balance reminder banner" },
  { href: "#member-count-badge", label: "Member count badge" },
  { href: "#quick-action-banner", label: "Quick action banner" },
  { href: "#dropdown-select", label: "Dropdown select" },
  { href: "#amount-hero-inner", label: "Amount hero inner" },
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
                    <DesignIcon name={icon.name} size="medium" />
                  </div>
                </Sample>
              ))}
            </div>
          </section>
          <ButtonsPanel />
          <ChipIconButtonPanel />
          <BadgesPanel />
          <AvatarsPanel />
          <GreetingBlockPanel />
          <AmountDisplayPanel />
          <PaymentDirectionIndicatorPanel />
          <AdmissionExpenseCardPanel />
          <ExpenseRowPanel />
          <ExpenseFieldPanel />
          <AmountCardPanel />
          <MemberAmountRowPanel />
          <ExpenseSummarySheetPanel />
          <ExpenseSummaryRowPanel />
          <ExpenseItemsCardPanel />
          <ItemListCardPanel />
          <SelectChipPanel />
          <TripCodeBadgePanel />
          <TripArcPanel />
          <TripCardPanel />
          <NotificationRowPanel />
          <DetailsAccordionPanel />
          <HeaderPanel />
          <SeeAllButtonPanel />
          <SectionHeaderLabelPanel />
          <ProfileMenuPanel />
          <TripTabsPanel />
          <BottomNavigationBarPanel />
          <ActionsDockPanel />
          <PendingMembersBannerPanel />
          <BalanceReminderBannerPanel />
          <MemberCountBadgePanel />
          <QuickActionBannerPanel />
          <DropdownSelectPanel />
          <AmountHeroInnerPanel />
          <BalanceSummaryGallery />
        </div>
      </main>
    </div>
  )
}
