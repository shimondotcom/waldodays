// Server-side replacement for `createClientFromRequest` from the Base44 SDK, so
// the ported functions keep their original code:
//   base44.auth.me()                         -> signed-in Waldo user (or null)
//   base44.entities.X...                     -> as the signed-in user (row level security applies)
//   base44.asServiceRole.entities.X...       -> full access (service role)
//   base44.functions.invoke / asServiceRole.functions.invoke('sendEmailResend', ...)
//   base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body })
// plus `serve()`, a Deno.serve wrapper that adds CORS and, for scheduler-only
// functions, checks the internal secret header.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createEntities } from './entities.js';
import { sendEmail } from './email.js';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
let serviceClient: SupabaseClient | null = null;

export function getServiceClient(): SupabaseClient {
  serviceClient ??= createClient(SUPABASE_URL, SERVICE_ROLE_KEY, noSession);
  return serviceClient;
}

function bearer(req: Request): string | null {
  const header = req.headers.get('Authorization') || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  // The anon / publishable key is not a user session.
  return token && token !== ANON_KEY && !token.startsWith('sb_') ? token : null;
}

// deno-lint-ignore no-explicit-any
async function invokeFunction(name: string, body: Record<string, any> = {}): Promise<any> {
  if (name === 'sendEmailResend') {
    const { to, subject, html, from_name } = body as Record<string, string>;
    if (!to || !subject || !html) return { data: { error: 'Missing required fields' }, status: 400 };
    const data = await sendEmail(to, subject, html, from_name);
    return { data, status: 200 };
  }
  throw new Error(`functions.invoke('${name}') is not available inside edge functions`);
}

const integrations = {
  Core: {
    async SendEmail({ to, subject, body, from_name }: { to: string; subject: string; body: string; from_name?: string }) {
      return await sendEmail(to, subject, body, from_name || 'Waldo', { wrap: false });
    },
  },
};

export function createClientFromRequest(req: Request) {
  const token = bearer(req);
  const service = getServiceClient();
  const userClient = token
    ? createClient(SUPABASE_URL, ANON_KEY, { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } })
    : createClient(SUPABASE_URL, ANON_KEY, noSession);

  // deno-lint-ignore no-explicit-any
  let mePromise: Promise<any> | null = null;
  const me = () => {
    mePromise ??= (async () => {
      if (!token) return null;
      const { data, error } = await service.auth.getUser(token);
      if (error || !data?.user) return null;
      const { data: row } = await service.from('users').select('*').eq('auth_id', data.user.id).maybeSingle();
      return row ?? null;
    })();
    return mePromise;
  };

  return {
    auth: { me },
    // A database function, called as the signed-in user (signed out: as anon).
    rpc: (fn: string, args?: Record<string, unknown>) => userClient.rpc(fn, args),
    entities: createEntities(userClient),
    functions: { invoke: invokeFunction },
    integrations,
    asServiceRole: {
      entities: createEntities(service),
      functions: { invoke: invokeFunction },
      integrations,
    },
  };
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-waldo-internal',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

export async function isInternal(req: Request): Promise<boolean> {
  const candidate = req.headers.get('x-waldo-internal');
  if (!candidate) return false;
  const { data, error } = await getServiceClient().rpc('waldo_check_internal_secret', { candidate });
  return !error && data === true;
}

/** Deno.serve with CORS. `internal: true` = only the scheduler / database may call it. */
export function serve(handler: (req: Request) => Response | Promise<Response>, options: { internal?: boolean } = {}) {
  return Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: CORS_HEADERS });
    }
    if (options.internal && !(await isInternal(req))) {
      return Response.json({ error: 'Forbidden' }, { status: 403, headers: CORS_HEADERS });
    }
    const res = await handler(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  });
}
