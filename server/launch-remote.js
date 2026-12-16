import { adminSupabase } from './admin.js';

export function remoteConfigured() {
  return Boolean((process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY));
}

export async function readRemotePhotos() {
  if (!remoteConfigured()) return null;
  const { data, error } = await adminSupabase().from('site_content').select('value').eq('key', 'launch_photos').maybeSingle();
  if (error) {
    if (/site_content|schema cache|does not exist|Could not find/i.test(error.message || '')) return null;
    throw error;
  }
  const photos = data?.value?.photos;
  return Array.isArray(photos) && photos.length ? photos : null;
}

export async function writeRemotePhotos(photos) {
  if (!remoteConfigured()) throw new Error('Launch photo editing is not configured. Apply the launch photos migration and Supabase keys.');
  const { error } = await adminSupabase().from('site_content').upsert({
    key: 'launch_photos',
    value: { photos },
    updated_at: new Date().toISOString()
  }, { onConflict: 'key' });
  if (error) throw new Error('Could not save the photographs. Apply the launch photos migration first.');
  return photos;
}

export async function uploadRemoteImage(id, buffer) {
  const supabase = adminSupabase();
  const path = `${id}.jpg`;
  const { error } = await supabase.storage.from('launch-photos').upload(path, buffer, {
    contentType: 'image/jpeg',
    upsert: true
  });
  if (error) throw new Error('Could not store the photograph. Create the launch-photos storage bucket from the migration.');
  const { data } = supabase.storage.from('launch-photos').getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}
