// A separate sign-in for the Waldo iPhone app's background check-ins.
//
// The app (mobile/) shows the website in a WebView, where the person signs
// in as usual. The app's background task needs its own session: sharing the
// website's would make both refresh the same token, and Supabase would then
// sign the person out. So the app sends the website's access token here once
// and gets back a one-time token for the SAME user, which it exchanges with
// supabase.auth.verifyOtp({ type: 'magiclink', token_hash }) for a session of
// its own. Only ever for the caller themself; nothing is emailed.
//
//   POST, Authorization: Bearer <the signed-in user's access token>
//   -> { token_hash }
//
// Standalone on purpose (no _shared imports). Deploy with verify_jwt on.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return Response.json({ error: 'Please sign in first.' }, { status: 401 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: { user }, error } = await db.auth.getUser(jwt);
  if (error || !user?.email) return Response.json({ error: 'Please sign in first.' }, { status: 401 });

  const { data: profile } = await db.from('users').select('deleted, disabled').eq('auth_id', user.id).maybeSingle();
  if (!profile || profile.deleted || profile.disabled) {
    return Response.json({ error: 'This Waldo account is closed.' }, { status: 403 });
  }

  const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email: user.email });
  if (linkError || !link?.properties?.hashed_token || link.user?.id !== user.id) {
    return Response.json({ error: 'Could not sign the app in. Please try again.' }, { status: 500 });
  }
  return Response.json({ token_hash: link.properties.hashed_token });
});
