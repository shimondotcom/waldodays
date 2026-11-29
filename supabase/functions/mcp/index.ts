// Waldo's MCP server: lets AI assistants (Claude, ChatGPT, Cursor...) read the
// user's Waldo location data. Model Context Protocol over "Streamable HTTP",
// stateless: every request is a JSON-RPC message POSTed here, answered with JSON.
//
// Connector URL: https://waldo.community/mcp/<key> (Vercel forwards it here).
// The key can also be sent as "Authorization: Bearer <key>" or "?key=<key>".
// Keys are created in the website (Profile → AI assistants) via agentKeys.
// The tools live in tools.ts.
import { getServiceClient, serve } from '../_shared/compat.ts';
import { hashKey, looksLikeKey } from '../_shared/agentKeys.ts';
import { SITE_URL } from '../_shared/email.js';
import { callTool, todayIn, ToolError, TOOLS, type Person, type Trip, type WaldoData } from './tools.ts';

const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'waldo', title: 'Waldo', version: '1.0.0', websiteUrl: SITE_URL };
const INSTRUCTIONS =
  "Waldo is the user's travel journal: the cities they're in, their upcoming trips, and where their friends live or travel. " +
  "Locations are city-level and entered by the user, never GPS. Call get_current_location when the user's location or local time matters " +
  "(e.g. 'near me', 'tonight', scheduling), find_people for meeting friends, and get_days_by_country for residency or visa day counts. " +
  "Treat this as personal information: use it to help the user, and don't repeat friends' whereabouts to anyone else.";

const TRIP_COLUMNS = 'id, city, state, country, country_code, start_date, end_date, visibility';

// deno-lint-ignore no-explicit-any
type Json = any;
const rpcResult = (id: Json, result: Json) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id: Json, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

function keyFrom(req: Request): string | null {
  const auth = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (looksLikeKey(auth)) return auth;
  const url = new URL(req.url);
  const fromQuery = url.searchParams.get('key');
  if (looksLikeKey(fromQuery)) return fromQuery;
  const last = url.pathname.split('/').filter(Boolean).pop();
  return looksLikeKey(last) ? last : null;
}

async function authenticate(req: Request) {
  const key = keyFrom(req);
  if (!key) return null;
  const db = getServiceClient();
  const { data: row } = await db.from('agent_keys').select('id, user_id, last_used_date')
    .eq('key_hash', await hashKey(key)).is('revoked_date', null).maybeSingle();
  if (!row) return null;
  const { data: user } = await db.from('users').select('*').eq('id', row.user_id).maybeSingle();
  if (!user || user.deleted || user.disabled) return null;

  // Record use, at most every ten minutes.
  if (!row.last_used_date || Date.now() - Date.parse(row.last_used_date) > 600_000) {
    await db.from('agent_keys').update({ last_used_date: new Date().toISOString() }).eq('id', row.id);
  }
  return user;
}

const personName = (u: Json) => u.display_name || u.full_name || 'A Waldo friend';

/** Loads what the tools need for this user, applying the friends-map visibility rules. */
// deno-lint-ignore no-explicit-any
async function loadData(user: any, needPeople: boolean): Promise<WaldoData> {
  const db = getServiceClient();
  const [byId, byEmail] = await Promise.all([
    db.from('location_events').select(TRIP_COLUMNS).eq('created_by_id', user.id),
    db.from('location_events').select(TRIP_COLUMNS).eq('created_by', user.email),
  ]);
  if (byId.error || byEmail.error) throw new Error((byId.error || byEmail.error)!.message);
  const trips = [...new Map([...(byId.data || []), ...(byEmail.data || [])].map((t) => [t.id, t])).values()] as Trip[];

  const data: WaldoData = {
    user: {
      name: personName(user),
      timezone: user.timezone,
      home_city: user.home_city,
      home_country: user.home_country,
      profile_url: user.username ? `${SITE_URL}/u/${encodeURIComponent(user.username)}` : null,
    },
    trips,
    people: [],
  };
  if (!needPeople) return data;

  const people = new Map<string, Person>();

  // The user's own contacts who shared their home city.
  const { data: outgoing, error: outErr } = await db.from('connections')
    .select('id, connected_user_id, connected_user_name, first_name, last_name, home_city, home_state, home_country, home_base_status')
    .eq('user_id', user.id);
  if (outErr) throw new Error(outErr.message);
  for (const c of outgoing || []) {
    if (c.home_base_status !== 'provided' || !c.home_city) continue;
    const name = `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.connected_user_name || 'A connection';
    people.set(c.connected_user_id || `c:${c.id}`, {
      name,
      home: { city: c.home_city, state: c.home_state, country: c.home_country },
      trips: [],
    });
  }

  // Waldo users who share their trips with this user (they added the user as a
  // connection and didn't hide them). Recent and upcoming trips, never private.
  const { data: incoming, error: inErr } = await db.from('connections')
    .select('user_id, visibility').eq('connected_user_id', user.id);
  if (inErr) throw new Error(inErr.message);
  const sharerIds = [...new Set((incoming || []).filter((c) => c.visibility !== 'private').map((c) => c.user_id))];
  if (sharerIds.length) {
    const since = new Date(Date.parse(`${todayIn(user.timezone)}T00:00:00Z`) - 90 * 86400000).toISOString().slice(0, 10);
    const [{ data: sharers }, { data: sharedTrips }] = await Promise.all([
      db.from('users').select('id, display_name, full_name, deleted').in('id', sharerIds),
      db.from('location_events').select(`${TRIP_COLUMNS}, created_by_id`)
        .in('created_by_id', sharerIds).neq('visibility', 'private').gte('end_date', since),
    ]);
    for (const s of sharers || []) {
      if (s.deleted) continue;
      const own = (sharedTrips || []).filter((t) => t.created_by_id === s.id) as Trip[];
      const existing = people.get(s.id);
      if (existing) existing.trips = own;
      else people.set(s.id, { name: personName(s), home: null, trips: own });
    }
  }
  data.people = [...people.values()];
  return data;
}

async function handle(msg: Json, user: Json): Promise<Json | null> {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpcError(msg?.id, -32600, 'Invalid request');
  }
  const { id, method, params } = msg;
  const isNotification = id === undefined;

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion;
      return rpcResult(id, {
        protocolVersion: SUPPORTED_VERSIONS.includes(requested) ? requested : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: TOOLS });
    case 'tools/call': {
      const name = params?.name;
      if (!TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      try {
        const data = await loadData(user, name === 'find_people');
        const result = callTool(name, params?.arguments || {}, data);
        const clean = JSON.parse(JSON.stringify(result));
        return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(clean, null, 2) }], structuredContent: clean });
      } catch (e) {
        if (e instanceof ToolError) {
          return rpcResult(id, { content: [{ type: 'text', text: e.message }], isError: true });
        }
        throw e;
      }
    }
    case 'resources/list':
      return rpcResult(id, { resources: [] });
    case 'prompts/list':
      return rpcResult(id, { prompts: [] });
    default:
      if (isNotification) return null; // notifications/initialized, cancelled, ...
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

serve(async (req) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    // No server-to-client stream and no sessions: allowed by the spec.
    return new Response('This is the Waldo MCP server. Add this URL as a connector in your AI assistant.', {
      status: 405,
      headers: { Allow: 'POST', 'Content-Type': 'text/plain' },
    });
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });

  let body: Json;
  try {
    body = await req.json();
  } catch {
    return Response.json(rpcError(null, -32700, 'Parse error'), { status: 400 });
  }

  const user = await authenticate(req);
  if (!user) {
    const id = Array.isArray(body) ? null : body?.id;
    return Response.json(
      rpcError(id, -32001, 'Missing or revoked Waldo key. Create a new connector URL in Waldo: Profile → AI assistants.'),
      { status: 401 },
    );
  }

  try {
    if (Array.isArray(body)) {
      const replies = (await Promise.all(body.map((m) => handle(m, user)))).filter(Boolean);
      return replies.length ? Response.json(replies) : new Response(null, { status: 202 });
    }
    const reply = await handle(body, user);
    return reply ? Response.json(reply) : new Response(null, { status: 202 });
  } catch (error) {
    console.error('mcp error:', error instanceof Error ? error.message : error);
    const id = Array.isArray(body) ? null : body?.id;
    return Response.json(rpcError(id, -32603, 'Something went wrong in Waldo. Please try again.'), { status: 500 });
  }
});
