import { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { waldo } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { myLocationsQuery } from '@/lib/locationsQuery';
import { travelHistory } from '@/lib/travelHistory';
import OwnerControls from './OwnerControls';
import { t } from '@/lib/i18n';

const TravelHistory = lazy(() => import('./TravelHistory'));

const isEmpty = (travel) => !travel?.countries?.length && !travel?.states?.length;

/**
 * The travel history on a profile page. Visitors get what the server sent
 * (nothing, unless the owner turned it on). The owner always sees theirs,
 * worked out from their own trips, with the switch to show it.
 */
export default function TravelSection({ profileId, travel }) {
  const { user } = useAuth();
  if (user && [user.username, user.profile_id].includes(profileId)) return <OwnTravel key={user.id} user={user} />;
  if (isEmpty(travel)) return null;
  return <Suspense fallback={null}><TravelHistory {...travel} /></Suspense>;
}

function OwnTravel({ user }) {
  const { checkAppState } = useAuth();
  const { data: trips } = useQuery(myLocationsQuery);
  const [isPublic, setIsPublic] = useState(user.travel_history_public === true);
  const [hidden, setHidden] = useState(user.travel_history_hidden || []);
  const [editing, setEditing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const everything = trips ? travelHistory(trips) : null;
  if (isEmpty(everything)) return null;

  const savePublic = async (fields) => {
    const saved = await waldo.auth.updateMe(fields);
    setIsPublic(saved.travel_history_public === true);
    checkAppState();
  };

  // One save at a time, so two quick taps can't undo each other.
  const toggle = async (code) => {
    if (saving) return;
    const before = hidden;
    const next = before.includes(code) ? before.filter((c) => c !== code) : [...before, code];
    setHidden(next);
    setSaving(true);
    setFailed(false);
    try {
      await waldo.auth.updateMe({ travel_history_hidden: next });
      checkAppState();
    } catch {
      setHidden(before);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <OwnerControls isPublic={isPublic} editing={editing} onEdit={setEditing} onSave={savePublic} />
      {failed && <p role="alert" className="text-sm text-red-600">{t('That place didn’t save. Please try again.')}</p>}
      <Suspense fallback={null}>
        {editing
          ? <TravelHistory {...everything} hidden={hidden} onToggle={toggle} />
          : <TravelHistory {...travelHistory(trips, { hidden })} canShare />}
      </Suspense>
    </div>
  );
}
