import { expect, fn } from "storybook/test"

import preview from "../../.storybook/preview"
import { IconButton } from "./icon-button"
import { Header } from "./header"

const onHome = fn()
const onSettings = fn()
const onClose = fn()

const meta = preview.meta({
  component: Header,
  args: {
    variant: "center",
    title: "Siargao Trip",
    code: "SIAG-26",
    subtitle: "Tap items to approve, return, or delete",
  },
  argTypes: {
    variant: {
      control: "radio",
      options: ["center", "left"],
    },
    code: {
      control: "text",
    },
    subtitle: {
      control: "text",
    },
    left: {
      control: false,
    },
    right: {
      control: false,
    },
  },
  globals: {
    backgrounds: { value: "surface" },
  },
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="w-full bg-surface">
        <Story />
      </div>
    ),
  ],
  render: (args) => {
    const isLeft = args.variant === "left"
    return (
      <Header
        {...args}
        title={isLeft ? "Select pending expenses" : args.title}
        left={
          isLeft ? undefined : (
            <IconButton
              icon="home"
              aria-label="Go to trip list"
              onClick={onHome}
            />
          )
        }
        right={
          isLeft ? (
            <IconButton
              icon="close"
              aria-label="Close this panel"
              onClick={onClose}
            />
          ) : (
            <IconButton
              icon="settings"
              aria-label="Open trip settings"
              onClick={onSettings}
            />
          )
        }
      />
    )
  },
})

export const Default = meta.story({
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const header = canvasElement.querySelector('[data-slot="header"]')
    await expect(header).toBeTruthy()
    await expect(header!.getBoundingClientRect().width).toBe(window.innerWidth - 24)

    if (args.variant === "left") {
      await expect(
        canvas.getByRole("heading", { name: "Select pending expenses" })
      ).toBeVisible()
      await expect(canvas.getByText(String(args.subtitle))).toBeVisible()
      await expect(
        canvas.queryByRole("button", { name: "Go to trip list" })
      ).toBeNull()
      await userEvent.click(
        canvas.getByRole("button", { name: "Close this panel" })
      )
      await expect(onClose).toHaveBeenCalled()
      return
    }

    await expect(
      canvas.getByRole("heading", { name: args.title })
    ).toBeVisible()
    if (args.code) {
      await expect(canvas.getByText(args.code)).toBeVisible()
    } else {
      await expect(canvas.queryByText("SIAG-26")).toBeNull()
    }
    await userEvent.click(
      canvas.getByRole("button", { name: "Go to trip list" })
    )
    await expect(onHome).toHaveBeenCalled()
    await userEvent.click(
      canvas.getByRole("button", { name: "Open trip settings" })
    )
    await expect(onSettings).toHaveBeenCalled()
  },
})
