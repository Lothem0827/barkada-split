import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { DesignIcon } from "@/components/design-system/icons"
import { ActionsDock } from "./actions-dock"
import { TallyButton } from "./tally-button"

const onJoin = fn()
const onAdd = fn()

const meta = preview.meta({
  component: ActionsDock,
  render: () => (
    <ActionsDock>
      <TallyButton variant="secondary" size="lg" onClick={onJoin}>
        <DesignIcon name="qr" aria-hidden />
        Join with code
      </TallyButton>
      <TallyButton variant="primary" size="lg" onClick={onAdd}>
        <DesignIcon name="plus" aria-hidden />
        Add new trip
      </TallyButton>
    </ActionsDock>
  ),
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent }) => {
    const dock = canvasElement.querySelector('[data-slot="actions-dock"]')
    await expect(dock).toBeTruthy()
    await expect(dock!.getBoundingClientRect().width).toBe(window.innerWidth - 24)
    const join = canvas.getByRole("button", { name: "Join with code" })
    const add = canvas.getByRole("button", { name: "Add new trip" })
    await expect(join).toBeVisible()
    await expect(add).toBeVisible()
    await expect(join.getBoundingClientRect().width).toBe(
      add.getBoundingClientRect().width
    )
    await userEvent.click(join)
    await expect(onJoin).toHaveBeenCalled()
    await userEvent.click(add)
    await expect(onAdd).toHaveBeenCalled()
  },
})
