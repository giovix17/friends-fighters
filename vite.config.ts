import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    proxy: { '/api': 'http://127.0.0.1:3001' }
  },
  build: { chunkSizeWarningLimit: 650, rollupOptions: { output: { manualChunks(id) { if (id.includes('/node_modules/three/')) return 'vendor-three'; } } } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
});
