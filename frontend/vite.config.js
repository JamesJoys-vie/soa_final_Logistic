import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      // Mọi API đi qua API Gateway (cổng 8000), giống hệt khi Gateway phục vụ bản build.
      // Gateway kiểm tra JWT, gắn X-User-* rồi chuyển tiếp tới Auth, Inventory, Shipment, Request.
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true
      }
    }
  }
});
