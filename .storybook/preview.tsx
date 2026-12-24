import { definePreview } from '@storybook/nextjs-vite'
import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import addonThemes from '@storybook/addon-themes';
import { withThemeByClassName } from '@storybook/addon-themes';
import { Geist, Geist_Mono } from 'next/font/google';
import localFont from 'next/font/local';

import '../app/globals.css';
import { ThemeProvider } from '../components/theme-provider';
import { Toaster } from '../components/ui/toast';

const fontSans = Geist({ subsets: ['latin'], variable: '--font-sans' });

const fontDisplay = localFont({
  src: '../public/fonts/MintGrotesk-Bold.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-display',
  display: 'swap',
});

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export default definePreview({
  addons: [addonA11y(), addonDocs(), addonThemes()],
  parameters: {
    layout: 'centered',
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
    backgrounds: {
      options: {
        surface: { name: 'bg-surface', value: 'var(--surface)' },
        background: { name: 'bg-background', value: 'var(--background)' },
        card: { name: 'bg-card', value: 'var(--card)' },
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: 'surface' },
  },
  decorators: [
    withThemeByClassName({
      themes: { light: '', dark: 'dark' },
      defaultTheme: 'light',
    }),
    (Story) => (
      <div
        className={`${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable} flex min-h-dvh w-full items-center justify-center font-sans antialiased`}
      >
        <ThemeProvider>
          <Toaster>
            <Story />
          </Toaster>
        </ThemeProvider>
      </div>
    ),
  ],
});