import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // All API calls go through the API Gateway (port 8000), same as when it serves the build.
      // The Gateway checks the JWT, sets X-User-* and forwards to Auth, Inventory, Shipment, Request.
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true
      }
    }
  }
});
