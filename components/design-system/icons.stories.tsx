import { useEffect, useRef } from "react"
import { expect } from "storybook/test"
import { useArgs } from "storybook/preview-api"

import preview from "../../.storybook/preview"
import { DESIGN_ICONS, DesignIcon, type DesignIconName } from "./icons"

const DEFAULT_LABELS = new Set(DESIGN_ICONS.map((icon) => icon.label))

function iconLabel(name: DesignIconName) {
  return DESIGN_ICONS.find((icon) => icon.name === name)?.label ?? name
}

const meta = preview.meta({
  component: DesignIcon,
  args: {
    name: "plus",
    "aria-label": iconLabel("plus"),
  },
  argTypes: {
    name: {
      control: "select",
      options: DESIGN_ICONS.map((icon) => icon.name),
    },
    size: {
      control: "radio",
      options: ["small", "medium", "large"],
    },
    "aria-label": {
      control: "text",
    },
  },
  decorators: [
    function LabelFromName(Story, { args }) {
      const [, updateArgs] = useArgs()
      const lastName = useRef(args.name)

      useEffect(() => {
        const next = iconLabel(args.name)
        const current = args["aria-label"]
        const nameChanged = lastName.current !== args.name
        lastName.current = args.name
        if (current === next) return
        if (nameChanged || !current || DEFAULT_LABELS.has(current)) {
          updateArgs({ "aria-label": next })
        }
      }, [args.name, args["aria-label"], updateArgs])

      return <Story />
    },
  ],
  globals: {
    backgrounds: { value: "background" },
  },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Add a new item")).toBeVisible()
  },
})
