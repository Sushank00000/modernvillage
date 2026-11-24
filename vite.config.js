import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { apiPlugin } from './server/api.js';

export default defineConfig({
  plugins: [react(), apiPlugin()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // Lets a tunnel (cloudflared / ngrok) forward public addresses to this computer.
    // Only use while you're sharing the site; it's safe to remove the line afterwards.
    allowedHosts: true,
  },
});
