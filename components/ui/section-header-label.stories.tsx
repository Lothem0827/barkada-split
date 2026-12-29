import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { SeeAllButton } from "./see-all-button"
import { SectionHeaderLabel } from "./section-header-label"

const onSeeAll = fn()

const meta = preview.meta({
  component: SectionHeaderLabel,
  args: {
    label: "Quick Actions",
    action: <SeeAllButton onClick={onSeeAll} />,
  },
  globals: {
    backgrounds: { value: "background" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full bg-background">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    const header = canvasElement.querySelector(
      '[data-slot="section-header-label"]'
    )
    await expect(header).toBeTruthy()
    await expect(header!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    await expect(canvas.getByText("Quick Actions")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "See all" }))
    await expect(onSeeAll).toHaveBeenCalled()
  },
})
