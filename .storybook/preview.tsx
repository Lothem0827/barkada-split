import { type ReactNode, useRef } from "react"
import { definePreview } from "@storybook/nextjs-vite"
import addonDocs from "@storybook/addon-docs"
import { Geist, Geist_Mono } from "next/font/google"
import { OutlineGapLabels } from "./outline-gaps"
import "../app/globals.css"

const fontSans = Geist({ subsets: ["latin"], variable: "--font-sans" })
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

function PreviewSurface({
  children,
  showGaps,
}: {
  children: ReactNode
  showGaps: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <>
      <div
        ref={ref}
        className="min-h-screen bg-surface p-[12px] text-foreground"
      >
        {children}
      </div>
      {showGaps ? <OutlineGapLabels root={ref} /> : null}
    </>
  )
}

export default definePreview({
  addons: [addonDocs()],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  globalTypes: {
    theme: {
      description: "Color theme",
      toolbar: {
        title: "Theme",
        icon: "circlehollow",
        items: ["light", "dark"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [
    (Story, context) => {
      const showGaps =
        !context.parameters?.outline?.disable &&
        [true, "true"].includes(context.globals?.outline)
      return (
        <div
          className={[
            context.globals.theme === "dark" ? "dark" : "",
            "font-sans antialiased",
            fontSans.variable,
            fontMono.variable,
          ].join(" ")}
        >
          <PreviewSurface showGaps={showGaps}>
            <Story />
          </PreviewSurface>
        </div>
      )
    },
  ],
})
