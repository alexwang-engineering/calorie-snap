import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const isElectron = process.env.BUILD_TARGET === 'electron'
// The public web page is served from a sub-path (e.g. /calorie-snap/).
const pagesBase = process.env.CS_BASE_PATH
const publicBase = pagesBase ?? '/'

// Share-card tags for the public web page only: they need the page's full
// address, which only the Pages build knows.
const PAGES_ORIGIN = 'https://alexwang-engineering.github.io'
function shareCard(): Plugin {
  return {
    name: 'calorie-snap-share-card',
    transformIndexHtml(html) {
      if (!pagesBase) return html
      const url = PAGES_ORIGIN + pagesBase
      const desc = 'A food tracker built around the UK front-of-pack label. Search, scan or type a food; your log stays in your browser.'
      const tags = [
        ['og:type', 'website'], ['og:url', url], ['og:title', 'Calorie Snap'], ['og:description', desc],
        ['og:image', url + 'social-card.jpg'], ['og:image:width', '1200'], ['og:image:height', '750'],
        ['og:image:alt', 'Three phone screens of Calorie Snap: today with calories left and the nutrition label, a food sheet, and a week of bars against the goal'],
      ].map(([k, v]) => `    <meta property="${k}" content="${v}" />`)
      tags.push('    <meta name="twitter:card" content="summary_large_image" />')
      return html.replace('</title>\n', '</title>\n' + tags.join('\n') + '\n')
    },
  }
}

export default defineConfig({
  base: pagesBase ?? (isElectron ? './' : '/'),
  plugins: [
    react(),
    shareCard(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon-32.png', 'icons/*.png'],
      manifest: {
        name: 'Calorie Snap',
        short_name: 'Calorie Snap',
        description: 'Log what you eat by photo, barcode, search or a sentence, and see the day at a glance.',
        theme_color: '#1d5c3a',
        background_color: '#f6f2eb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: publicBase,
        scope: publicBase,
        icons: [
          { src: publicBase + 'icons/icon-72x72.png',   sizes: '72x72',   type: 'image/png' },
          { src: publicBase + 'icons/icon-96x96.png',   sizes: '96x96',   type: 'image/png' },
          { src: publicBase + 'icons/icon-128x128.png', sizes: '128x128', type: 'image/png' },
          { src: publicBase + 'icons/icon-144x144.png', sizes: '144x144', type: 'image/png' },
          { src: publicBase + 'icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
          { src: publicBase + 'icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: publicBase + 'icons/icon-384x384.png', sizes: '384x384', type: 'image/png' },
          { src: publicBase + 'icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/world\.openfoodfacts\.org/,
            handler: 'NetworkFirst',
            options: { cacheName: 'off-api', expiration: { maxEntries: 50, maxAgeSeconds: 86400 } },
          },
          {
            // The camera scanner on iPhone, about 1 MB: kept after its first use, so it also works offline.
            urlPattern: /\.wasm$/,
            handler: 'CacheFirst',
            options: { cacheName: 'scanner', expiration: { maxEntries: 2 } },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5174',
        changeOrigin: true,
      },
    },
  },
})
