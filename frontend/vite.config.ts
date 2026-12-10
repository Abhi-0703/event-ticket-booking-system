import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Matches CORS_ORIGIN in the backend's .env.example. Failing loudly on a taken
    // port beats silently moving to 5174 and being refused by CORS.
    strictPort: true,
  },
});
