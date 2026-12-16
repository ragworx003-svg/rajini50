import './server/load-env.js';

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { adminConfigured, isAdmin } from './server/admin.js';
import { devApi } from './server/dev-api.js';
import { createPhotoId, decodeJpegDataUrl, readLaunchManifest, saveLaunchImage, writeLaunchManifest } from './server/launch-photos.js';

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 3_500_000) {
        settled = true;
        reject(new Error('Image is too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try { resolveBody(JSON.parse(Buffer.concat(chunks).toString() || '{}')); }
      catch { reject(new Error('Invalid request')); }
    });
    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function canEditLaunchPhotos(req) {
  return isAdmin(req) || !adminConfigured();
}

function launchPhotoApi() {
  const handle = async (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    if (path !== '/api/launch-photos' && path !== '/api/admin/launch-photos') return next();
    try {
      if (path === '/api/launch-photos') {
        if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
        return sendJson(res, 200, { photos: readLaunchManifest() });
      }
      if (!canEditLaunchPhotos(req)) return sendJson(res, 401, { error: 'Sign in to edit launch photos' });
      if (req.method === 'GET') return sendJson(res, 200, { photos: readLaunchManifest() });
      const body = req.method === 'DELETE' || req.method === 'PUT' || req.method === 'POST' ? await readJson(req) : {};
      if (req.method === 'PUT') return sendJson(res, 200, { photos: writeLaunchManifest(body.photos || []) });
      if (req.method === 'DELETE') {
        const photos = readLaunchManifest().filter(photo => photo.id !== body.id);
        return sendJson(res, 200, { photos: writeLaunchManifest(photos) });
      }
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
      const id = body.id || createPhotoId();
      const src = saveLaunchImage(id, decodeJpegDataUrl(body.image));
      const existing = readLaunchManifest();
      const photo = {
        id,
        src,
        alt: body.alt,
        caption: body.caption,
        banner: Boolean(body.banner),
        gallery: body.gallery !== false,
        position: body.position || 'center',
        width: Number(body.width) || undefined,
        height: Number(body.height) || undefined
      };
      const photos = existing.some(item => item.id === id)
        ? existing.map(item => item.id === id ? { ...item, ...photo, src } : item)
        : [...existing, photo];
      return sendJson(res, 200, { photos: writeLaunchManifest(photos), photo });
    } catch (error) {
      return sendJson(res, 400, { error: error.message || 'Could not update the photographs' });
    }
  };
  return {
    name: 'launch-photo-api',
    configureServer(server) { server.middlewares.use(handle); },
  };
}

function htmlPageRewrites() {
  const map = {
    '/buy': '/buy.html',
    '/buy/': '/buy.html',
    '/admin': '/admin.html',
    '/admin/': '/admin.html',
  };
  const rewrite = (req, _res, next) => {
    const [path, query] = (req.url || '').split('?');
    if (map[path]) req.url = map[path] + (query ? `?${query}` : '');
    next();
  };
  return {
    name: 'html-page-rewrites',
    configureServer(server) { server.middlewares.use(rewrite); },
    configurePreviewServer(server) { server.middlewares.use(rewrite); },
  };
}

export default defineConfig({
  plugins: [react(), launchPhotoApi(), devApi(), htmlPageRewrites()],
  server: {
    port: 3000,
    host: true,
  },
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        buy: resolve(process.cwd(), 'buy.html'),
        admin: resolve(process.cwd(), 'admin.html'),
      },
    },
  },
});
