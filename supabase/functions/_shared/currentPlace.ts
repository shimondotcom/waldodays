// Where someone is now, for the few public surfaces Waldo has (profile page,
// email signature, embed). Trips themselves are always private: only the
// city/country of today's stay (or the most recent past one) leaves Waldo.
// Calendar trips still waiting for the owner's review are skipped, and so are
// past stays found in their photos.
// deno-lint-ignore no-explicit-any
export function currentPlace(events: any[]) {
  const today = new Date().toISOString().split('T')[0];
  const confirmed = (events || []).filter((e) => !e.needs_review && e.start_date && e.source !== 'iphone_photos');
  const current = confirmed
    .filter((e) => e.start_date <= today && (!e.end_date || e.end_date >= today))
    .sort((a, b) => (b.start_date > a.start_date ? 1 : -1))[0];
  const last = confirmed
    .filter((e) => e.end_date && e.end_date < today)
    .sort((a, b) => (b.end_date > a.end_date ? 1 : -1))[0];
  const location = current || last || null;
  return { location, isCurrent: !!current };
}
