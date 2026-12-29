import { definePreview } from '@storybook/nextjs-vite'
import addonDocs from '@storybook/addon-docs'
import { Geist, Geist_Mono } from 'next/font/google'
import '../app/globals.css'

const fontSans = Geist({ subsets: ['latin'], variable: '--font-sans' })
const fontMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' })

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
      description: 'Color theme',
      toolbar: {
        title: 'Theme',
        icon: 'circlehollow',
        items: ['light', 'dark'],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, context) => (
      <div
        className={[
          context.globals.theme === 'dark' ? 'dark' : '',
          'antialiased font-sans',
          fontSans.variable,
          fontMono.variable,
        ].join(' ')}
      >
        <div className="min-h-screen bg-surface p-6 text-foreground">
          <Story />
        </div>
      </div>
    ),
  ],
})
