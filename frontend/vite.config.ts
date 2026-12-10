import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    // PWA: se instala en la pantalla de inicio, abre a pantalla completa y carga
    // al instante desde caché (el código de la app queda guardado en el teléfono).
    VitePWA({
      // "prompt": la nueva versión espera a que el usuario toque "Actualizar",
      // para no recargar la página en mitad de un entrenamiento.
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'GymTracker',
        short_name: 'GymTracker',
        description: 'Registra tus entrenamientos, rutinas y el progreso de cada músculo.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f8fafc',
        theme_color: '#2563eb',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Entrenar', url: '/entrenar', icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
          { name: 'Medir', url: '/fisico/medir', icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
        // El chunk del modelo 3D pesa ~850 KB.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        // Las llamadas a la API nunca salen de la caché: siempre datos frescos.
        navigateFallbackDenylist: [/^\/api/],
        cleanupOutdatedCaches: true,
        // Recibe los avisos push (alarma de descanso con la pantalla bloqueada).
        importScripts: ['sw-push.js'],
        // Fotos de ejercicios (~3 MB en total): no se descargan al instalar, sino la
        // primera vez que se ven, y desde ahí quedan guardadas (sirven sin internet).
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/exercises/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fotos-ejercicios',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  // El modelo 3D se carga de forma diferida; sin esto Vite descubre three.js a
  // mitad de sesión y puede duplicar React ("Invalid hook call") en desarrollo.
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
  server: {
    port: 5173,
    // En desarrollo, /api se reenvía al backend local. Así se puede abrir la
    // app desde el celular (misma WiFi) sin exponer el backend ni tocar CORS.
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        // Para el navegador todo es el mismo origen (pasa por Vite), así que el
        // CORS del backend no aplica. Quitamos "Origin" porque, al abrir la app
        // por la IP de la red (p. ej. desde el iPhone), el backend la rechazaba
        // con 403 "Invalid CORS request" al no ser localhost:5173.
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        },
      },
    },
  },
})
