// Personal keys for the MCP server (see supabase/functions/mcp).
// A key looks like "waldo_" + 48 hex characters. Only its SHA-256 hash is stored.

export const KEY_PREFIX = 'waldo_';

export function generateKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return KEY_PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const looksLikeKey = (s: string | null | undefined): s is string =>
  typeof s === 'string' && /^waldo_[0-9a-f]{48}$/.test(s);

/** What the website shows for a key: never the hash, only the first characters. */
export const displayPrefix = (key: string) => key.slice(0, KEY_PREFIX.length + 6);
