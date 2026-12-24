// Waldo's client for Supabase. It keeps the call shapes the app used with the
// Base44 SDK (entities, auth, functions.invoke, integrations.Core.UploadFile),
// so pages and components only had to change their import.
import { createClient } from '@supabase/supabase-js';
import { createEntities } from '../../supabase/functions/_shared/entities.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

function httpError(message, status, data) {
  const err = new Error(message);
  err.status = status;
  err.response = { status, data: data ?? { error: message } };
  return err;
}

async function currentUserRow() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase.from('users').select('*').eq('auth_id', session.user.id).maybeSingle();
  if (error) throw httpError(error.message, 500);
  return data;
}

// True once a sign-out that leaves the page has started (see auth.logout).
let loggingOut = false;
export const isLoggingOut = () => loggingOut;

const auth = {
  /** The signed-in Waldo user record; throws 401 when signed out. */
  async me() {
    const row = await currentUserRow();
    if (!row) throw httpError('Not signed in', 401);
    return row;
  },
  async isAuthenticated() {
    try {
      return !!(await currentUserRow());
    } catch {
      return false;
    }
  },
  /** Updates the signed-in user's own record (only a few fields are allowed). */
  async updateMe(data) {
    const me = await auth.me();
    return entities.User.update(me.id, data);
  },
  /** Saves the language on the account: for Waldo's emails, and in Supabase Auth for the sign-in ones. */
  async saveLanguage(language) {
    await Promise.all([auth.updateMe({ language }), supabase.auth.updateUser({ data: { language } })]);
  },
  async logout(redirectUrl) {
    // Signing out makes Layout see a signed-out visitor on a private page and
    // send them to /login?next=<that page>. When we're leaving on purpose that
    // would win the race, and the next account signed in here would land on
    // the page the last one signed out from (Profile). Layout checks this.
    if (redirectUrl) loggingOut = true;
    await supabase.auth.signOut();
    if (redirectUrl) window.location.replace(redirectUrl);
  },
  redirectToLogin(nextUrl) {
    const next = nextUrl ? `?next=${encodeURIComponent(nextUrl)}` : '';
    window.location.href = `/login${next}`;
  },
};

const entities = createEntities(supabase);

const functions = {
  /** Calls an edge function; resolves to { data, status } like the Base44 SDK. */
  async invoke(name, body = {}) {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) {
      let payload = null;
      let status = error.context?.status ?? 500;
      try {
        payload = await error.context?.json();
      } catch {
        // response body wasn't JSON
      }
      throw httpError(payload?.error || error.message, status, payload);
    }
    return { data, status: 200 };
  },
};

const integrations = {
  Core: {
    /** Uploads a file to the public "uploads" bucket and returns { file_url }. */
    async UploadFile({ file }) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw httpError('Sign in to upload files', 401);
      const ext = (file.name?.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${session.user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('uploads').upload(path, file, {
        contentType: file.type || undefined,
        upsert: false,
      });
      if (error) throw httpError(error.message, 400);
      const { data } = supabase.storage.from('uploads').getPublicUrl(path);
      return { file_url: data.publicUrl };
    },
  },
};

export const waldo = { auth, entities, functions, integrations };
