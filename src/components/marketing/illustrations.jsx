import { Bell, CalendarDays, Check, Github, Lock, Mail, MapPin, Navigation } from 'lucide-react';
import Logo from '@/components/Logo';
import { cn } from '@/lib/utils';
import { language, t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// Illustrations for the homepage and the feature pages, drawn from markup so
// they follow the light/dark theme. Example people and numbers, not anyone's.

// Sunday first, as in the calendar below (1 March 2026 was a Sunday).
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(language().locale, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.UTC(2026, 2, 1 + i)));

// The 📍 emoji as drawn in the signature image (Twemoji, CC-BY 4.0).
export function PinEmoji() {
  return (
    <svg viewBox="0 0 36 36" className="w-4 h-4 shrink-0">
      <ellipse cx="18" cy="34.5" fill="#292F33" rx="4" ry="1.5" />
      <path fill="#99AAB5" d="M14.339 10.725S16.894 34.998 18.001 35c1.106.001 3.66-24.275 3.66-24.275h-7.322z" />
      <circle cx="18" cy="8" r="8" fill="#DD2E44" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// A public profile on a phone (what anyone with your link sees),
// with the arrival email your people get.
// ---------------------------------------------------------------------------

export function ProfilePhone() {
  return (
    <div className="relative w-full max-w-[22rem] mx-auto animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      <div className="rounded-[2.75rem] border-[10px] border-ink bg-paper shadow-[0_40px_90px_-30px_rgba(28,25,23,0.45)] overflow-hidden">
        <div className="h-6 flex justify-center pt-1.5"><span className="w-20 h-4 rounded-full bg-ink" /></div>
        <div className="mx-auto mt-1 w-fit rounded-full bg-gray-100 px-3 py-1 text-[11px] text-gray-500">waldodays.com/u/miguel</div>

        {/* Mirrors the real /u/ page (PublicProfile.jsx): header, avatar, name,
            current city, and the subscribe card. */}
        <div className="mt-2 border-b border-gray-200 px-4 h-11 flex items-center justify-between">
          <Logo className="h-5" />
          <span className="text-[10px] font-medium bg-ink text-paper px-2.5 py-1 rounded-full">{t('Start your own')}</span>
        </div>

        <div className="px-4 pt-7 pb-8">
          <div className="text-center">
            <span className="mx-auto flex w-16 h-16 items-center justify-center rounded-full bg-brand text-white text-2xl border-4 border-surface shadow-md">M</span>
            <p className="mt-3 font-display text-3xl text-ink leading-tight">Miguel Rivera</p>
            <p className="mt-1.5 flex items-center justify-center gap-1 text-xs font-medium text-brand">
              <MapPin className="w-3.5 h-3.5" />{' '}{t('Currently in Lisbon, Portugal')}
            </p>
          </div>

          <div className="mt-6 rounded-2xl bg-surface border border-gray-200 shadow-sm p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-900"><Bell className="w-3.5 h-3.5 text-brand" />{t('Get Miguel’s updates')}</p>
            <p className="mt-1 text-[11px] leading-snug text-gray-400">{t('An email when Miguel arrives somewhere new. Unsubscribe anytime.')}</p>
            <div className="mt-3 flex gap-2">
              <span className="flex-1 h-8 rounded-md border border-gray-200 px-2.5 text-[11px] text-gray-400 flex items-center">your@email.com</span>
              <span className="h-8 px-3 rounded-md bg-brand text-white text-[11px] font-medium flex items-center">{t('Subscribe')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 -end-2 sm:-end-16 w-56 rounded-2xl bg-ink text-paper shadow-xl px-4 py-3 animate-float">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><Mail className="w-3 h-3" />{t('Email to Miguel’s people')}</p>
        <p className="mt-1 text-sm leading-snug">{t('Miguel is now in Lisbon ✈️')}</p>
      </div>
      <div className="absolute -bottom-6 -start-2 sm:-start-14 rounded-2xl bg-surface border border-gray-200 shadow-xl px-4 py-3 text-xs text-gray-500">
        <p className="text-gray-400">--</p>
        <p className="mt-0.5 flex items-center gap-1.5"><PinEmoji />{t('Currently in Lisbon, Portugal')}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The Dashboard on a phone.
// ---------------------------------------------------------------------------

const FLAGS = { IL: '🇮🇱', US: '🇺🇸', GB: '🇬🇧', PT: '🇵🇹' };

const MOCK_COUNTRIES = [
  { name: t('Israel'), code: 'IL', days: 141 },
  { name: t('United States'), code: 'US', days: 96 },
  { name: t('Portugal'), code: 'PT', days: 23 },
  { name: t('United Kingdom'), code: 'GB', days: 9 },
];

// March 2026 (the 1st is a Sunday), the country or countries of each day.
// A travel day shows both flags. Days after MOCK_TODAY are planned trips.
const MOCK_TODAY = 19;
const MOCK_MONTH = [
  ['IL'], ['IL'], ['IL'], ['IL'], ['IL'], ['IL'], ['IL', 'US'],
  ['US'], ['US'], ['US'], ['US'], ['US'], ['US'], ['US', 'GB'],
  ['GB'], ['GB'], ['GB', 'IL'], ['IL'], ['IL'], ['IL'], ['IL'],
  ['IL'], ['IL'], ['IL'], ['IL', 'PT'], ['PT'], ['PT'], ['PT'],
];

function FlagDay({ day, codes }) {
  const today = day === MOCK_TODAY;
  const planned = day > MOCK_TODAY;
  return (
    <div
      className={cn(
        'rounded-lg flex flex-col items-center pt-1 pb-1.5 gap-0.5',
        today ? 'bg-brand/10 ring-1 ring-brand/40' : 'bg-gray-50',
        planned && 'border border-dashed border-gray-300 bg-transparent',
      )}
    >
      <span className={cn('text-[10px] leading-none tabular-nums', today ? 'text-brand font-semibold' : planned ? 'text-gray-400' : 'text-gray-600')}>{day}</span>
      <span className={cn('flex h-4 items-center text-[13px] leading-none', planned && 'opacity-50')}>
        {codes.map((c, i) => <span key={c} className={cn(i > 0 && '-ms-1.5')}>{FLAGS[c]}</span>)}
      </span>
    </div>
  );
}

export function DaysPhone() {
  return (
    <div className="relative w-full max-w-[22rem] mx-auto animate-fade-up [animation-delay:150ms]" aria-hidden="true">
      <div className="rounded-[2.75rem] border-[10px] border-ink bg-paper shadow-[0_40px_90px_-30px_rgba(28,25,23,0.45)] overflow-hidden">
        <div className="h-6 flex justify-center pt-1.5"><span className="w-20 h-4 rounded-full bg-ink" /></div>
        <div className="px-4 pb-5 pt-2 space-y-3">
          <div className="flex items-end justify-between">
            <p className="font-display text-3xl text-ink leading-none">{t('Dashboard')}</p>
            <p className="text-xs text-gray-500">2026</p>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 px-4 py-3 flex items-center gap-3">
            <Navigation className="w-4 h-4 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{t('Today: Tel Aviv')}</p>
              <p className="text-[11px] text-gray-500">{t('Logged automatically · 8:02 AM')}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 p-3">
            <div className="flex items-baseline justify-between px-0.5 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t('March 2026')}</p>
              <p className="text-[10px] text-gray-400">{t('Dashed: planned')}</p>
            </div>
            <div className="grid grid-cols-7 gap-1 mb-1 text-center text-[9px] font-medium text-gray-400">
              {WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {MOCK_MONTH.map((codes, i) => <FlagDay key={i} day={i + 1} codes={codes} />)}
            </div>
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 divide-y divide-gray-100">
            {MOCK_COUNTRIES.map((c) => (
              <div key={c.name} className="flex items-center gap-2.5 px-4 py-2">
                <span className="text-base leading-none">{FLAGS[c.code]}</span>
                <span className="text-sm text-ink flex-1">{c.name}</span>
                <span className="text-sm font-semibold text-ink tabular-nums">{c.days}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-surface border border-gray-200 px-4 py-3">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold text-ink">{t('Israel: 183 days')}</p>
              <p className="text-sm text-ink"><span className="font-semibold">164</span><span className="text-gray-400"> / 183</span></p>
            </div>
            <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden flex">
              <span className="h-full bg-brand" style={{ width: '77%' }} />
              <span className="h-full bg-brand/40" style={{ width: '12.5%' }} />
            </div>
            <p className="mt-1.5 text-[11px] text-gray-600">{t('18 more days stays under 183')}</p>
          </div>
        </div>
      </div>

      <div className="absolute -top-5 -end-2 sm:-end-16 w-52 rounded-2xl bg-ink text-paper shadow-xl px-4 py-3 animate-float">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-60"><CalendarDays className="w-3 h-3" />{t('From your calendar')}</p>
        <p className="mt-1 text-sm leading-snug">{t('TLV → LIS, Mar 25 · counted as planned')}</p>
      </div>
    </div>
  );
}

const CARD = 'rounded-2xl border border-gray-200 bg-surface shadow-[0_20px_60px_-30px_rgba(28,25,23,0.35)]';

export function SignatureEmail() {
  return (
    <div className={cn(CARD, 'p-6 text-[15px] text-gray-700')} aria-hidden="true">
      <div className="text-xs text-gray-400 pb-3 mb-4 border-b border-gray-100">{t('To: Dana  ·  Subject: Coffee next week?')}</div>
      <p>{t('Hi Dana, I’m around Tuesday and Wednesday if you’re free.')}</p>
      <p className="mt-4">{tx('Best,<0/>Miguel', null, [<br />])}</p>
      <div className="mt-5 text-gray-400">--</div>
      <div className="mt-1.5 flex items-center gap-1.5 text-gray-500">
        <PinEmoji />
        {t('Currently in Lisbon, Portugal')}
      </div>
    </div>
  );
}

// The X logo; lucide only has the old Twitter bird.
export function XLogo({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

// One person's city in the three places Waldo keeps it up to date.
export function SyncedProfiles() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className={cn(CARD, 'p-5')}>
        <p className="text-xs text-gray-400 pb-3 border-b border-gray-100"># team-product in Slack</p>
        <div className="flex gap-3 pt-3">
          <span className="flex w-9 h-9 shrink-0 items-center justify-center rounded-lg bg-ink text-paper text-sm font-semibold">M</span>
          <div className="min-w-0 text-sm">
            <p><span className="font-semibold text-ink">Miguel Rivera</span> <span className="text-gray-500">{t('🇵🇹 Lisbon, Portugal')}</span></p>
            <p className="text-gray-700">{t('Landed. Anyone around for lunch tomorrow?')}</p>
          </div>
        </div>
      </div>
      {[[XLogo, t('X profile')], [Github, t('GitHub profile')]].map(([Icon, label]) => (
        <div key={label} className={cn(CARD, 'flex items-center gap-3 p-5')}>
          <span className="flex w-9 h-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-ink"><Icon className="w-[18px] h-[18px]" /></span>
          <div className="min-w-0 text-sm">
            <p className="text-gray-500">{label}</p>
            <p className="flex items-center gap-1.5 font-medium text-ink"><MapPin className="w-3.5 h-3.5 text-brand" />{t('Lisbon, Portugal')}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SharedAndPrivate() {
  const list = (Icon, tone, items) => (
    <ul className="mt-3 space-y-2.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-gray-700"><Icon className={cn('w-4 h-4 shrink-0 mt-1', tone)} />{t}</li>
      ))}
    </ul>
  );
  return (
    <div className={cn(CARD, 'overflow-hidden')}>
      <div className="p-6">
        <p className="text-sm font-semibold text-ink">{t('What people see')}</p>
        {list(Check, 'text-brand', [t('The city and country you’re in, or were in last')])}
      </div>
      <div className="border-t border-gray-200 bg-gray-50 p-6">
        <p className="text-sm font-semibold text-ink">{t('What stays with you')}</p>
        {list(Lock, 'text-gray-400', [t('Your past and planned trips'), t('Your calendar and the events in it'), t('How many days you’ve spent anywhere'), t('Who else you share with')])}
      </div>
    </div>
  );
}

export function RepoCard() {
  return (
    <div className={cn(CARD, 'overflow-hidden')} aria-hidden="true">
      <div className="flex items-center gap-2.5 p-5 text-sm">
        <Github className="w-5 h-5 text-ink" />
        <span className="font-semibold text-ink">shimondotcom/waldodays</span>
        <span className="ms-auto rounded-full border border-gray-200 px-2 py-0.5 text-xs text-gray-500">{t('Public')}</span>
      </div>
      <ul className="border-t border-gray-200 divide-y divide-gray-100 text-sm">
        {[['src', t('the app')], ['supabase', t('database rules, calendar matching, emails')], ['SELF_HOSTING.md', t('run your own copy')], ['LICENSE', 'GNU AGPL-3.0']].map(([file, what]) => (
          <li key={file} className="flex justify-between gap-4 px-5 py-3">
            <span className="font-medium text-ink">{file}</span>
            <span className="text-end text-gray-500">{what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
