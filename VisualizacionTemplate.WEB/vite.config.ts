import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 4200,
    proxy: {
      '/api': {
        // 127.0.0.1 y no localhost: en Windows, localhost prueba IPv6 primero y cada petición tarda ~200 ms más.
        target: `http://127.0.0.1:${process.env.VITE_API_PORT ?? '8001'}`,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  preview: { port: 4200 },
  test: {
    environment: 'jsdom',
    // Con antivirus, cargar jsdom tarda ~40 s y Vitest aborta a los 60 s: un solo worker sin aislar lo carga una vez.
    // Las pruebas comparten estado de módulos; src/test/setup.ts lo limpia.
    pool: 'threads',
    maxWorkers: 1,
    isolate: false,
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.types.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
})
