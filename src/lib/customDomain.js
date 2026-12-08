// Waldo Pro custom domains (supabase/functions/_shared/customDomains.ts).
//
// The same app is served on every domain connected to the Vercel project. On
// a Waldo host it's the normal app; on anyone else's (updates.mayacohen.com) it's
// that person's small site: their page at /, plus the pages their emails link
// to (answer "Where are you?", unsubscribe, confirm a follow). Everything else
// goes to waldo.community.
import { supabase } from '@/api/waldoClient';
import { SITE_URL, isNativeApp } from '@/lib/native';

const WALDO_HOSTS = new Set(['waldo.community', 'www.waldo.community', 'localhost', '127.0.0.1', '0.0.0.0']);

/** True on waldo.community, previews, localhost and inside the app. */
export function isWaldoHost(host = window.location.hostname) {
  const h = String(host || '').toLowerCase();
  if (isNativeApp()) return true;
  try {
    if (h === new URL(SITE_URL).hostname) return true;
  } catch { /* ignore */ }
  return WALDO_HOSTS.has(h) || h.endsWith('.vercel.app') || h.endsWith('.local') || /^\d+\.\d+\.\d+\.\d+$/.test(h);
}

/** True when this page is open on someone's own domain. */
export const onCustomDomain = () => !isWaldoHost();

/** An absolute link to Waldo itself: same path on waldo.community from a custom domain, else relative. */
export function waldoHref(path = '/') {
  return onCustomDomain() ? `${SITE_URL}${path}` : path;
}

/**
 * Who this custom domain belongs to: { domain, profile_slug, display_name, avatar },
 * or null when it isn't live (unknown, still being set up, or no longer on Pro).
 */
export async function resolveCustomDomain(host = window.location.hostname) {
  const { data, error } = await supabase.rpc('waldo_custom_domain_site', { host });
  if (error) throw error;
  return (Array.isArray(data) ? data[0] : data) || null;
}
