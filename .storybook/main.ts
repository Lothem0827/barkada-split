import { defineMain } from '@storybook/nextjs-vite/node';

export default defineMain({
  "stories": [
    "../components/**/*.mdx",
    "../components/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    "@storybook/addon-docs"
  ],
  "framework": "@storybook/nextjs-vite",
  "storySorts": [
    {
      "order": ["Overview", "*"],
      "method": "alphabetical"
    }
  ],
  "staticDirs": [
    "../public"
  ]
});
