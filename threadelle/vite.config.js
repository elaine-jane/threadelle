import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// While developing, React runs at http://localhost:5173 and your PHP runs in XAMPP.
// This "proxy" forwards every request that starts with /backend to your PHP folder,
// so the browser thinks both are on the same address and CORS errors do not happen.
//
// If your PHP folder has a different path in htdocs, change the last part below.
// Example: C:\xampp\htdocs\Threadelle\threadelle_backend  ->  '/Threadelle/threadelle_backend'
export default defineConfig({
  plugins: [react()],
  server: {
    // also open the site to other devices on the same network (Ethernet or Wi-Fi):
    // they visit the "Network" address that npm run dev prints, like http://192.168.1.5:5173
    host: true,
    port: 5173,
    proxy: {
      '/backend': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/backend/, '/threadelle_backend'),
      },
    },
  },
});
