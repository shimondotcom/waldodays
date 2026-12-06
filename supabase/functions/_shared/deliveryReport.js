// Turns rows of public.deliveries into what the app shows for a trip update.
// Shared by getDeliveryReport and nudgeUnread. Pure functions, no I/O.

const PROBLEMS = new Set(['bounced', 'complained', 'failed', 'skipped']);
const REACHED = new Set(['sent', 'delivered', 'delayed']);

/**
 * One entry per person (a nudge and the original update are merged).
 * state: 'seen' | 'delivered' | 'sending' | 'digest' | 'bounced' | 'complained' | 'failed' | 'skipped'
 */
export function recipientsFromRows(rows) {
  const byPerson = new Map();
  for (const row of rows) {
    const key = row.connection_id || row.recipient_email;
    if (!byPerson.has(key)) byPerson.set(key, []);
    byPerson.get(key).push(row);
  }
  const people = [];
  for (const group of byPerson.values()) {
    group.sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));
    const first = group.find((r) => r.kind === 'update') || group[0];
    const latest = group[group.length - 1];
    const opened = group.find((r) => r.opened_at);
    const delivered = group.find((r) => r.status === 'delivered' || r.opened_at);
    const nudge = group.find((r) => r.kind === 'nudge');

    let state;
    if (opened) state = 'seen';
    else if (delivered) state = 'delivered';
    else if (group.some((r) => REACHED.has(r.status) || r.status === 'queued')) state = 'sending';
    else if (first.status === 'digest') state = 'digest';
    else state = PROBLEMS.has(latest.status) ? latest.status : 'sending';

    people.push({
      connection_id: first.connection_id,
      name: first.recipient_name,
      email: first.recipient_email,
      state,
      error: PROBLEMS.has(state) ? (latest.error || null) : null,
      sent_at: first.sent_at,
      delivered_at: delivered?.delivered_at || null,
      opened_at: opened?.opened_at || null,
      nudged_at: nudge?.sent_at || nudge?.created_date || null,
    });
  }
  return people;
}

/**
 * Marks problems the sender has already dealt with: the person was removed
 * from their list (resolved: 'removed') or their email address was changed
 * since (resolved: 'changed'). They stay in the report but stop counting as
 * problems. `connections` are the sender's current connections.
 */
export function markResolved(people, connections) {
  const byId = new Map((connections || []).map((c) => [c.id, String(c.connected_user_email || '').toLowerCase()]));
  for (const p of people) {
    if (!PROBLEMS.has(p.state) || !p.connection_id) continue;
    if (!byId.has(p.connection_id)) p.resolved = 'removed';
    else if (byId.get(p.connection_id) !== String(p.email || '').toLowerCase()) p.resolved = 'changed';
  }
  return people;
}

export function summarize(people) {
  const count = (states) => people.filter((p) => states.includes(p.state) && !p.resolved).length;
  return {
    total: people.length,
    sent: count(['seen', 'delivered', 'sending']),
    delivered: count(['seen', 'delivered']),
    seen: count(['seen']),
    sending: count(['sending']),
    digest: count(['digest']),
    problems: count(['bounced', 'complained', 'failed', 'skipped']),
  };
}

/** What a Free user sees: how many it went to, and any delivery problems. */
export function freeView(summary, people) {
  return {
    total: summary.total,
    sent: summary.sent,
    digest: summary.digest,
    problems: summary.problems,
    recipients: people
      .filter((p) => PROBLEMS.has(p.state) && !p.resolved)
      .map(({ name, email, state, error }) => ({ name, email, state, error })),
  };
}

export const NUDGE_MIN_AGE_HOURS = 12;
export const NUDGE_MAX_AGE_DAYS = 14;

/**
 * Whether the trip can be nudged now, and who would get it. People who
 * haven't opened it (opens are approximate: some mail apps never report
 * them, so a nudge can reach someone who did read it).
 */
export function nudgePlan(rows, people, now = Date.now()) {
  const updates = rows.filter((r) => r.kind === 'update' && r.sent_at);
  if (rows.some((r) => r.kind === 'nudge')) return { allowed: false, reason: 'already_nudged', targets: [] };
  if (!updates.length) return { allowed: false, reason: 'not_sent', targets: [] };
  const firstSent = Math.min(...updates.map((r) => Date.parse(r.sent_at)));
  if (now - firstSent < NUDGE_MIN_AGE_HOURS * 3600e3) return { allowed: false, reason: 'too_soon', targets: [] };
  if (now - firstSent > NUDGE_MAX_AGE_DAYS * 86400e3) return { allowed: false, reason: 'too_old', targets: [] };
  const targets = people.filter((p) => (p.state === 'delivered' || p.state === 'sending') && p.connection_id);
  if (!targets.length) return { allowed: false, reason: 'everyone_seen', targets: [] };
  return { allowed: true, reason: null, targets };
}
