import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe2, Link2, Loader2, Plus, Search, Users } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { categoryLabel, groupPath, groupsApi, groupSearchQuery, myGroupsQuery } from '@/lib/groups';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import GroupIcon from '@/components/groups/GroupIcon';
import GroupFormDialog from '@/components/groups/GroupFormDialog';
import PeopleGroupsSwitch from '@/components/groups/PeopleGroupsSwitch';

// Groups: the ones you're in (or asked to join), public groups to find, and
// "Create a group". Each group has its own page at /g/<slug>.
export default function Groups() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: mine = [], isLoading } = useQuery({ ...myGroupsQuery(user?.id), enabled: !!user?.id });
  const { data: found = [], isFetching: searching } = useQuery({ ...groupSearchQuery(debounced), enabled: !!user?.id });

  const active = mine.filter((g) => g.my_status === 'active');
  const requested = mine.filter((g) => g.my_status === 'requested');
  const mineIds = new Set(mine.map((g) => g.id));
  const discover = found.filter((g) => !mineIds.has(g.id));

  const create = async (form) => {
    const group = await groupsApi.create(form);
    queryClient.invalidateQueries({ queryKey: ['myGroups'] });
    navigate(`${groupPath(group)}?created=1`);
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Toolbar, matching Connections: switch on the left, the primary action on the right. */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <PeopleGroupsSwitch active="groups" className="mt-0" />
        <Button onClick={() => setCreating(true)} className="h-10 gap-1.5 rounded-full px-5 bg-brand hover:bg-brand-dark shrink-0">
          <Plus className="w-4 h-4" />
          <span className="lg:hidden">Create</span>
          <span className="hidden lg:inline">Create a group</span>
        </Button>
      </div>

      <div className="mt-6">
        <h1 className="font-display text-3xl sm:text-4xl text-ink">Groups</h1>
        <p className="mt-2 text-gray-600">Share updates with a class, a team or a community, without adding everyone one by one.</p>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-3">Your groups</h2>
        {isLoading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {active.map((g) => <li key={g.id}><GroupCard group={g} /></li>)}
            {requested.map((g) => <li key={g.id}><GroupCard group={g} /></li>)}
            <li>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="w-full h-full min-h-[88px] rounded-2xl border-2 border-dashed border-gray-300 text-gray-600 hover:border-brand hover:text-brand flex items-center justify-center gap-2 text-sm font-medium transition-colors"
              >
                <Plus className="w-5 h-5" />Create a group
              </button>
            </li>
          </ul>
        )}
        {!isLoading && !mine.length && (
          <p className="mt-3 text-sm text-gray-500">You&rsquo;re not in any groups yet. Find one below, open a group link someone sent you, or start your own.</p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-3">Find groups</h2>
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search public groups"
            className="pl-10 rounded-full bg-surface h-11"
            aria-label="Search public groups"
          />
          {searching && <Loader2 className="w-4 h-4 animate-spin text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />}
        </div>
        {discover.length > 0 ? (
          <ul className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {discover.map((g) => <li key={g.id}><GroupCard group={g} /></li>)}
          </ul>
        ) : !searching && (
          <p className="mt-4 text-sm text-gray-500">
            {debounced ? `No public groups match “${debounced}”.` : 'No public groups to show yet.'}
          </p>
        )}
      </section>

      <GroupFormDialog open={creating} onOpenChange={setCreating} onSave={create} />
    </div>
  );
}

export function GroupCard({ group }) {
  return (
    <Link
      to={groupPath(group)}
      className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-surface p-4 hover:shadow-md hover:border-gray-300 transition-all"
    >
      <GroupIcon group={group} className="w-14 h-14 text-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink truncate">{group.name}</p>
        <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {(group.member_count ?? 0).toLocaleString()} {group.member_count === 1 ? 'member' : 'members'}
          <span aria-hidden="true">·</span>
          {group.visibility === 'unlisted' ? <Link2 className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
          {categoryLabel(group.category)}
        </p>
      </div>
      {group.my_status === 'requested' && <span className="shrink-0 rounded-full bg-amber-50 text-amber-700 px-2.5 py-0.5 text-xs font-medium">Requested</span>}
      {group.my_role === 'admin' && group.pending_count > 0 && (
        <span className="shrink-0 rounded-full bg-brand text-white px-2.5 py-0.5 text-xs font-medium">{group.pending_count} to review</span>
      )}
      {group.my_role === 'admin' && !group.pending_count && <span className="shrink-0 text-xs text-gray-500">Admin</span>}
    </Link>
  );
}
