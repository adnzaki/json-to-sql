import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '0.0.0.0';
const distDir = path.join(__dirname, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('Error: Folder "dist" tidak ditemukan. Jalankan "npm run build" terlebih dahulu.');
  process.exit(1);
}

// Serve static assets from dist
app.use(
  express.static(distDir, {
    maxAge: '7d',
    setHeaders: (res, filePath) => {
      // Prevent caching for entry HTML, PWA manifest, and Service Worker
      if (
        filePath.endsWith('index.html') ||
        filePath.endsWith('sw.js') ||
        filePath.endsWith('manifest.webmanifest')
      ) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);

// SPA fallback for Vue Router (createWebHistory)
app.get('*', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`SchemaCraft server running at http://${HOST}:${PORT}`);
});
