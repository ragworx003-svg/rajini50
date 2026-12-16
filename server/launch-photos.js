import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const launchDir = join(root, 'public', 'launch');
const manifestPath = join(launchDir, 'manifest.json');
const ID_RE = /^[a-z0-9-]{1,40}$/;
const POSITION_RE = /^(?:center|left|right|top|bottom|\d{1,3}%)(?:\s+(?:center|left|right|top|bottom|\d{1,3}%))?$/;

export function readLaunchManifest() {
  try {
    const data = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Array.isArray(data.photos) ? data.photos.map(photo => normalizePhoto(photo)) : [];
  } catch {
    return [];
  }
}

export function sanitizeLaunchPhotos(photos) {
  if (!Array.isArray(photos)) throw new Error('Invalid photographs');
  return photos.map(photo => normalizePhoto(photo));
}

export function writeLaunchManifest(photos) {
  const next = sanitizeLaunchPhotos(photos);
  const previous = readLaunchManifest();
  const keep = new Set(next.map(photo => photo.id));
  mkdirSync(launchDir, { recursive: true });
  for (const photo of previous) {
    if (!keep.has(photo.id)) deleteLaunchFile(photo.id);
  }
  writeFileSync(manifestPath, `${JSON.stringify({ photos: next }, null, 2)}\n`);
  return next;
}

export function saveLaunchImage(id, buffer) {
  if (!ID_RE.test(id)) throw new Error('Invalid photo');
  if (!Buffer.isBuffer(buffer) || buffer.length < 100 || buffer.length > 2_500_000) {
    throw new Error('Image must be under 2.5 MB');
  }
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) throw new Error('Use a JPEG image');
  mkdirSync(launchDir, { recursive: true });
  writeFileSync(join(launchDir, `${id}.jpg`), buffer);
  return `/launch/${id}.jpg?v=${Date.now()}`;
}

export function decodeJpegDataUrl(dataUrl) {
  const match = /^data:image\/jpeg;base64,([a-z0-9+/=\s]+)$/i.exec(String(dataUrl || ''));
  if (!match) throw new Error('Choose a JPEG, PNG, or WebP image');
  return Buffer.from(match[1], 'base64');
}

export function createPhotoId() {
  return `photo-${Date.now().toString(36)}`;
}

function deleteLaunchFile(id) {
  if (!ID_RE.test(id)) return;
  const file = join(launchDir, `${id}.jpg`);
  if (existsSync(file)) unlinkSync(file);
}

function normalizePhoto(photo) {
  const id = String(photo?.id || '');
  if (!ID_RE.test(id)) throw new Error('Invalid photo');
  const src = String(photo?.src || '');
  if (!src.startsWith('/launch/') && !src.startsWith('https://')) throw new Error('Invalid photo address');
  const alt = String(photo?.alt || '').trim().slice(0, 180);
  if (!alt) throw new Error('Add a short description for each photo');
  const caption = String(photo?.caption || '').trim().slice(0, 140) || alt;
  const position = POSITION_RE.test(String(photo?.position || '')) ? String(photo.position) : 'center';
  const width = Number(photo?.width);
  const height = Number(photo?.height);
  return {
    id,
    src,
    alt,
    caption,
    banner: Boolean(photo?.banner),
    gallery: photo?.gallery !== false,
    position,
    ...(Number.isFinite(width) && width > 0 ? { width } : {}),
    ...(Number.isFinite(height) && height > 0 ? { height } : {})
  };
}
