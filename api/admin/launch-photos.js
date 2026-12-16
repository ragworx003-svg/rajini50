import { isAdmin, requestBody, sameOrigin, sendJson } from '../../server/admin.js';
import { createPhotoId, decodeJpegDataUrl, readLaunchManifest, sanitizeLaunchPhotos } from '../../server/launch-photos.js';
import { readRemotePhotos, remoteConfigured, uploadRemoteImage, writeRemotePhotos } from '../../server/launch-remote.js';

async function currentPhotos() {
  const remote = await readRemotePhotos();
  return remote || readLaunchManifest();
}

export default async function handler(req, res) {
  if (!isAdmin(req)) return sendJson(res, 401, { error: 'Sign in to edit launch photos' });
  if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Invalid request origin' });
  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      return sendJson(res, 200, { photos: await currentPhotos() });
    }
    if (!remoteConfigured()) return sendJson(res, 503, { error: 'Launch photo editing needs the Supabase migration and server key.' });
    const body = requestBody(req);
    if (req.method === 'PUT') {
      const photos = await writeRemotePhotos(sanitizeLaunchPhotos(body.photos || []));
      return sendJson(res, 200, { photos });
    }
    if (req.method === 'DELETE') {
      const photos = sanitizeLaunchPhotos((await currentPhotos()).filter(photo => photo.id !== body.id));
      return sendJson(res, 200, { photos: await writeRemotePhotos(photos) });
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
    const id = body.id || createPhotoId();
    const src = await uploadRemoteImage(id, decodeJpegDataUrl(body.image));
    const existing = await currentPhotos();
    const photo = {
      id, src, alt: body.alt, caption: body.caption,
      banner: Boolean(body.banner), gallery: body.gallery !== false,
      position: body.position || 'center', width: Number(body.width) || undefined, height: Number(body.height) || undefined
    };
    const photos = sanitizeLaunchPhotos(existing.some(item => item.id === id)
      ? existing.map(item => item.id === id ? { ...item, ...photo, src } : item)
      : [...existing, photo]);
    return sendJson(res, 200, { photos: await writeRemotePhotos(photos), photo });
  } catch (error) {
    return sendJson(res, 400, { error: error.message || 'Could not update the photographs' });
  }
}
