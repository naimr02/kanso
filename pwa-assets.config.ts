// Icons made from the logo. After changing it, run `npm run generate-icons` and commit the result.

import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// The logo's own background, so that the padding around it does not show.
const resizeOptions = { background: '#09090b', fit: 'contain' } as const

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    // A launcher may cut away everything outside a circle 80% as wide as the icon.
    maskable: { ...minimal2023Preset.maskable, padding: 0.3, resizeOptions },
    apple: { ...minimal2023Preset.apple, padding: 0.15, resizeOptions },
    assetName: (type, { width, height }) => {
      if (type === 'transparent') return `pwa-${width}x${height}.png`
      // Without a size: iOS also looks for this exact name by itself.
      return type === 'apple' ? 'apple-touch-icon.png' : `maskable-icon-${width}x${height}.png`
    },
  },
  images: ['public/kanso-logo.svg'],
})
