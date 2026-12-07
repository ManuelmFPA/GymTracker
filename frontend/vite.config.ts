import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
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
