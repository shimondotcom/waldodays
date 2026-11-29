import { createClientFromRequest, serve } from '../_shared/compat.ts';

/**
 * Public API — no authentication required.
 *
 * GET /getPublicTimeline?email=you@example.com
 *
 * Returns all public location events for the given user email.
 *
 * Response: { events: LocationEvent[] }
 *
 * Example (from your personal website):
 *   const res = await fetch('https://<your-function-url>/getPublicTimeline?email=you@example.com');
 *   const { events } = await res.json();
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const url = new URL(req.url);
    const email = url.searchParams.get('email');

    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Missing required query param: email' }),
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const base44 = createClientFromRequest(req);

    // Fetch all public location events for this user
    const allEvents = await base44.asServiceRole.entities.LocationEvent.list('-start_date', 200);
    const events = allEvents.filter(
      (e) => e.created_by === email && (e.visibility === 'public' || !e.visibility)
    );

    return new Response(JSON.stringify({ events }), { status: 200, headers: CORS_HEADERS });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: CORS_HEADERS }
    );
  }
});
