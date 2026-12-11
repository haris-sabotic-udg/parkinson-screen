import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'ParkinsonScreen – digitalna analiza motoričkih funkcija',
        short_name: 'ParkinsonScreen',
        description:
          'Edukativni i istraživački prototip za digitalnu analizu motoričkih funkcija pomoću kamere i ekrana osjetljivog na dodir.',
        theme_color: '#0e7490',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'any',
        lang: 'bs',
        start_url: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm}'],
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        runtimeCaching: [
          {
            // MediaPipe model (lokalni ili sa Google CDN-a) – keširati nakon prvog učitavanja
            urlPattern: /(hand_landmarker\.task$)/,
            handler: 'CacheFirst',
            options: { cacheName: 'mediapipe-model', expiration: { maxEntries: 2 } },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
});
