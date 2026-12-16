import { sendJson } from '../server/admin.js';
import { readLaunchManifest } from '../server/launch-photos.js';
import { readRemotePhotos } from '../server/launch-remote.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
  try {
    const remote = await readRemotePhotos();
    if (remote) {
      res.setHeader('Cache-Control', 'no-store');
      return sendJson(res, 200, { photos: remote });
    }
  } catch { /* Shipped photographs remain available. */ }
  res.setHeader('Cache-Control', 'no-store');
  return sendJson(res, 200, { photos: readLaunchManifest() });
}
