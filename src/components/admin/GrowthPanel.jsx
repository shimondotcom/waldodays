import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/api/waldoClient';

// Admin "Growth" panel: the numbers from public.waldo_admin_growth().
// The loop it follows: someone shares an update -> their people get an email ->
// some open it -> some sign up -> they share updates of their own.
const RANGES = [7, 30, 90];

const fmt = (n) => (n ?? 0).toLocaleString('en-US');
const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');

function Tile({ label, value, note }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-surface p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 font-display text-3xl leading-tight text-ink tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

// One series, one hue: each step's bar is its share of the first step.
function Funnel({ steps }) {
  const top = steps[0]?.value || 0;
  return (
    <ol className="space-y-2.5">
      {steps.map((step, i) => {
        const width = top ? Math.max((step.value / top) * 100, step.value ? 1 : 0) : 0;
        const prev = i > 0 ? steps[i - 1].value : null;
        return (
          <li key={step.label} title={`${step.label}: ${fmt(step.value)}${prev !== null ? ` (${pct(step.value, prev)} of the step before)` : ''}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-gray-700">{step.label}</span>
              <span className="tabular-nums text-ink">
                {fmt(step.value)}
                {prev !== null && <span className="ml-2 text-xs text-gray-500">{pct(step.value, prev)}</span>}
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-gray-100">
              <div className="h-2 rounded-full bg-ink/80" style={{ width: `${width}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Section({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-surface p-6">
      <h3 className="font-medium text-gray-900">{title}</h3>
      {hint && <p className="mt-1 text-sm text-gray-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function GrowthPanel() {
  const [days, setDays] = useState(30);
  const { data, isLoading, error } = useQuery({
    queryKey: ['adminGrowth', days],
    queryFn: async () => {
      const { data: result, error: rpcError } = await supabase.rpc('waldo_admin_growth', { days });
      if (rpcError) throw rpcError;
      return result;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium text-gray-900">Growth</h2>
        <div className="inline-flex rounded-full border border-gray-200 bg-surface p-0.5" role="group" aria-label="Time range">
          {RANGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`px-3 py-1 text-sm rounded-full ${days === d ? 'bg-ink text-white' : 'text-gray-600 hover:text-ink'}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      {isLoading && <div className="flex justify-center p-10"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>}
      {error && <p className="text-sm text-red-600" role="alert">Couldn't load growth numbers: {error.message}</p>}

      {data && <GrowthBody data={data} days={days} />}
    </div>
  );
}

function GrowthBody({ data, days }) {
  const { signups, users, loop, network, proximity, daily, senders } = data;
  const botShare = signups.attempts ? signups.attempts - signups.confirmed : 0;

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile label="People using Waldo" value={fmt(users.opened_app)} note={`${fmt(users.total)} accounts, ${fmt(users.opened_app)} opened the app`} />
        <Tile label="Shared in the last 7 days" value={fmt(users.posted_last_7d)} note={`${fmt(users.posted_ever)} have ever shared an update`} />
        <Tile label="Update emails opened" value={pct(loop.opened, loop.delivered)} note={`${fmt(loop.opened)} of ${fmt(loop.delivered)} delivered, last ${days} days`} />
        <Tile label="Recipients who joined" value={fmt(loop.recipients_who_joined)} note={`of ${fmt(loop.unique_recipients)} people emailed; ${fmt(loop.joined_and_posted)} then shared`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="The update loop" hint={`Updates shared in the last ${days} days, and what happened to the emails.`}>
          <Funnel steps={[
            { label: 'Emails sent', value: loop.emails },
            { label: 'Delivered', value: loop.delivered },
            { label: 'Opened', value: loop.opened },
            { label: 'Clicked through', value: loop.clicked },
          ]} />
          <p className="mt-4 text-xs text-gray-500">
            {fmt(loop.posts)} updates · {fmt(loop.bounced)} bounced · {fmt(loop.complained)} spam reports.
            Clicks stay at zero while click tracking is off for waldo.community in Resend; Vercel Analytics shows email visits by utm_campaign instead.
          </p>
        </Section>

        <Section title="New accounts" hint={`Sign-ups in the last ${days} days.`}>
          <Funnel steps={[
            { label: 'Sign-up attempts', value: signups.attempts },
            { label: 'Confirmed their email', value: signups.confirmed },
            { label: 'Opened the app', value: signups.opened_app },
            { label: 'Shared a first update', value: signups.shared_first_update },
          ]} />
          <p className="mt-4 text-xs text-gray-500">
            {botShare > 0
              ? `${fmt(botShare)} never confirmed. A big gap here usually means bots typing other people's addresses. `
              : ''}
            {fmt(signups.unconfirmed_total)} unconfirmed accounts in total.
          </p>
        </Section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section title="Network">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <dt className="text-gray-600">People added</dt><dd className="text-right tabular-nums text-ink">{fmt(network.connections)}</dd>
            <dt className="text-gray-600">Added in the last {days} days</dt><dd className="text-right tabular-nums text-ink">{fmt(network.added_in_period)}</dd>
            <dt className="text-gray-600">Of those, on Waldo</dt><dd className="text-right tabular-nums text-ink">{fmt(network.connections_on_waldo)}</dd>
            <dt className="text-gray-600">Bad addresses</dt><dd className="text-right tabular-nums text-ink">{fmt(network.bad_addresses)}</dd>
            <dt className="text-gray-600">Imported contacts not added yet</dt><dd className="text-right tabular-nums text-ink">{fmt(network.imported_not_added)} <span className="text-gray-500">of {fmt(network.imported_contacts)}</span></dd>
            <dt className="text-gray-600">Calendars connected</dt><dd className="text-right tabular-nums text-ink">{fmt(users.calendar_connected)}</dd>
            <dt className="text-gray-600">Waldo Plus</dt><dd className="text-right tabular-nums text-ink">{fmt(users.plus)}</dd>
          </dl>
        </Section>

        <Section title="Proximity newsletter" hint={`Guides are written every week for ${fmt(proximity.cities_with_guides)} cities.`}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <dt className="text-gray-600">Confirmed subscribers</dt><dd className="text-right tabular-nums text-ink">{fmt(proximity.active)}</dd>
            <dt className="text-gray-600">Waiting to confirm</dt><dd className="text-right tabular-nums text-ink">{fmt(proximity.pending)}</dd>
            <dt className="text-gray-600">New in the last {days} days</dt><dd className="text-right tabular-nums text-ink">{fmt(proximity.new_in_period)}</dd>
            <dt className="text-gray-600">Unsubscribed</dt><dd className="text-right tabular-nums text-ink">{fmt(proximity.unsubscribed)}</dd>
            <dt className="text-gray-600">City requests</dt><dd className="text-right tabular-nums text-ink">{fmt(proximity.city_requests)}</dd>
          </dl>
          {proximity.by_city.length > 0 && (
            <table className="mt-4 w-full text-sm">
              <thead><tr className="text-left text-xs text-gray-500"><th className="font-medium py-1">City</th><th className="font-medium py-1 text-right">Confirmed</th><th className="font-medium py-1 text-right">Pending</th></tr></thead>
              <tbody>
                {proximity.by_city.map((c) => (
                  <tr key={c.city} className="border-t border-gray-100">
                    <td className="py-1.5 text-gray-700">{c.city}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{fmt(c.active)}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{fmt(c.pending)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </div>

      <Section title="Who's sharing" hint={`Emails and opens in the last ${days} days.`}>
        {senders.length === 0 ? <p className="text-sm text-gray-500">Nobody has added people yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-gray-500">
                <th className="font-medium py-1">Person</th>
                <th className="font-medium py-1 text-right">People</th>
                <th className="font-medium py-1 text-right">Updates</th>
                <th className="font-medium py-1 text-right">Emails</th>
                <th className="font-medium py-1 text-right">Opened</th>
                <th className="font-medium py-1 text-right">Last update</th>
              </tr></thead>
              <tbody>
                {senders.map((s, i) => (
                  <tr key={`${s.name}-${i}`} className="border-t border-gray-100">
                    <td className="py-1.5 text-gray-700">{s.name}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{fmt(s.people)}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{fmt(s.posts)}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{fmt(s.emails)}</td>
                    <td className="py-1.5 text-right tabular-nums text-ink">{s.emails ? `${fmt(s.opened)} (${pct(s.opened, s.emails)})` : '–'}</td>
                    <td className="py-1.5 text-right text-gray-600">{s.last_post ? new Date(s.last_post).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Day by day" hint="Sign-up attempts include unconfirmed ones.">
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface"><tr className="text-left text-xs text-gray-500">
              <th className="font-medium py-1">Day</th>
              <th className="font-medium py-1 text-right">Sign-up attempts</th>
              <th className="font-medium py-1 text-right">Confirmed</th>
              <th className="font-medium py-1 text-right">Updates</th>
              <th className="font-medium py-1 text-right">Emails</th>
              <th className="font-medium py-1 text-right">Opened</th>
            </tr></thead>
            <tbody>
              {[...daily].reverse().map((d) => (
                <tr key={d.day} className="border-t border-gray-100">
                  <td className="py-1.5 text-gray-700">{new Date(`${d.day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{fmt(d.signup_attempts)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{fmt(d.signups)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{fmt(d.posts)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{fmt(d.emails)}</td>
                  <td className="py-1.5 text-right tabular-nums text-ink">{fmt(d.opened)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
