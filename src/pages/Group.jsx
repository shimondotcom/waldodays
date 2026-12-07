import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Check, Copy, Globe2, Link2, Loader2, LogOut, Mail, MapPin, MoreHorizontal, Pencil, Plus, RefreshCw,
  Settings, Share2, ShieldCheck, Trash2, UserCheck, Users, X,
} from 'lucide-react';
import { supabase } from '@/api/waldoClient';
import { useAuth } from '@/lib/AuthContext';
import { categoryLabel, groupUrl, groupsApi, inviteUrl } from '@/lib/groups';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import GroupIcon from '@/components/groups/GroupIcon';
import GroupFormDialog from '@/components/groups/GroupFormDialog';
import PostCard from '@/components/updates/PostCard';
import Composer from '@/components/updates/Composer';
import Logo from '@/components/Logo';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

// A group's page, /g/<slug>. Anyone with the link sees its name, icon,
// description and size, and can join or ask to join (signing up first if
// needed). Members see the group's updates and who's in it; admins also
// review requests, invite people and edit the group.
//   ?invite=<code>  an invite link or emailed invite: joins without approval
//   ?join=1         back from signing in: opens the join dialog
//   ?tab=members    (from the "asked to join" email)
export default function Group() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const invite = searchParams.get('invite');
  const [tab, setTab] = useState(searchParams.get('tab') || 'updates');
  const [joining, setJoining] = useState(false);
  const [composing, setComposing] = useState(false);
  const [editing, setEditing] = useState(false);

  const groupQuery = useQuery({
    queryKey: ['group', slug, invite, user?.id],
    queryFn: () => groupsApi.get(slug, invite),
    enabled: !isLoadingAuth,
  });
  const group = groupQuery.data;
  const isMember = group?.my_status === 'active';
  const isAdmin = group?.my_role === 'admin';
  const canJoinNow = group && (group.join_policy === 'open' || group.invite_valid || group.invited);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['group', slug] });
    queryClient.invalidateQueries({ queryKey: ['myGroups'] });
    queryClient.invalidateQueries({ queryKey: ['groupMembers'] });
  };

  // Old app links used the group id; once found, show the real address.
  useEffect(() => {
    if (group && group.slug !== slug) navigate(`/g/${group.slug}${window.location.search}`, { replace: true });
  }, [group, slug, navigate]);

  useEffect(() => {
    if (searchParams.get('created')) {
      const next = new URLSearchParams(searchParams);
      next.delete('created');
      setSearchParams(next, { replace: true });
      setTab('invite');
    }
  }, [searchParams, setSearchParams]);

  // Back from signing in with ?join=1.
  useEffect(() => {
    if (searchParams.get('join') && group && isAuthenticated && !group.my_status) {
      setJoining(true);
      const next = new URLSearchParams(searchParams);
      next.delete('join');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, group, isAuthenticated]);

  const startJoin = () => {
    if (!isAuthenticated) {
      const next = new URLSearchParams(searchParams);
      next.set('join', '1');
      const back = `/g/${group.slug}?${next.toString()}`;
      window.location.href = `/login?mode=signup&next=${encodeURIComponent(back)}`;
      return;
    }
    setJoining(true);
  };

  const leave = useMutation({
    mutationFn: () => groupsApi.leave(group.id),
    onSuccess: () => {
      const wasMember = group.my_status === 'active';
      toast.success(wasMember ? `You left ${group.name}` : 'Request withdrawn');
      refresh();
      if (wasMember) navigate('/Groups');
    },
    onError: (err) => toast.error(err.message),
  });

  const shareLocation = useMutation({
    mutationFn: (on) => groupsApi.setMySettings(group.id, { shareLocation: on }),
    onSuccess: (_, on) => {
      toast.success(on ? 'Members can see which city you’re in' : 'You’re off this group’s map');
      refresh();
      queryClient.invalidateQueries({ queryKey: ['groupLocations'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error('Couldn’t copy. Select the link and copy it instead.');
    }
  };

  const share = async () => {
    const url = groupUrl(group);
    if (navigator.share) {
      try {
        await navigator.share({ title: group.name, text: `Join ${group.name} on Waldo`, url });
        return;
      } catch {
        // cancelled: fall back to copying
      }
    }
    copy(url, 'Link');
  };

  if (groupQuery.isLoading || isLoadingAuth) {
    return <Shell signedOut={!isAuthenticated}><div className="py-24 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div></Shell>;
  }
  if (!group) {
    return (
      <Shell signedOut={!isAuthenticated}>
        <div className="max-w-md mx-auto py-20 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto" />
          <h1 className="mt-4 font-display text-3xl text-ink">Group not found</h1>
          <p className="mt-2 text-gray-600">This group may have been deleted, or the link is from an older version of Waldo. Ask whoever sent it for a new one.</p>
          <Button asChild className="mt-6 rounded-full bg-brand hover:bg-brand-dark">
            <Link to={isAuthenticated ? '/Groups' : '/'}>{isAuthenticated ? 'See groups' : 'Go to Waldo'}</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  const tabs = [
    ['updates', 'Updates'],
    ['members', `Members${isAdmin && group.pending_count ? ` (${group.pending_count} new)` : ''}`],
    ...(isAdmin ? [['invite', 'Invite'], ['settings', 'Settings']] : []),
  ];

  return (
    <Shell signedOut={!isAuthenticated}>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <section className="rounded-3xl border border-gray-200 bg-surface p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <GroupIcon group={group} className="w-20 h-20 sm:w-24 sm:h-24 text-3xl" rounded="rounded-2xl" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl sm:text-4xl leading-tight text-ink break-words">{group.name}</h1>
              <p className="mt-1.5 text-sm text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1"><Users className="w-4 h-4" />{(group.member_count ?? 0).toLocaleString()} {group.member_count === 1 ? 'member' : 'members'}</span>
                <span aria-hidden="true">·</span>
                <span>{categoryLabel(group.category)}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {group.visibility === 'unlisted' ? <><Link2 className="w-3.5 h-3.5" />Unlisted</> : <><Globe2 className="w-3.5 h-3.5" />Public</>}
                </span>
              </p>
              {isAdmin && <p className="mt-1 text-xs font-medium text-brand inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />You&rsquo;re an admin</p>}
            </div>
          </div>

          {group.description && <p className="mt-4 text-[15px] leading-relaxed text-ink whitespace-pre-line">{group.description}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {isMember ? (
              <>
                <Button onClick={() => setComposing(true)} className="rounded-full bg-brand hover:bg-brand-dark px-5">
                  <Plus className="w-4 h-4 mr-1.5" />Post in group
                </Button>
                <Button variant="outline" onClick={share} className="rounded-full"><Share2 className="w-4 h-4 mr-1.5" />Share</Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="rounded-full" aria-label="More"><MoreHorizontal className="w-4 h-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isAdmin && <DropdownMenuItem onClick={() => setEditing(true)}><Pencil className="w-4 h-4 mr-2" />Edit group</DropdownMenuItem>}
                    <DropdownMenuItem onClick={() => copy(groupUrl(group), 'Link')}><Copy className="w-4 h-4 mr-2" />Copy link</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => leave.mutate()} className="text-red-600 focus:text-red-600">
                      <LogOut className="w-4 h-4 mr-2" />Leave group
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : group.my_status === 'requested' ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-800 px-4 py-2 text-sm font-medium">
                  <Check className="w-4 h-4" />Request sent
                </span>
                {canJoinNow ? (
                  <Button onClick={startJoin} className="rounded-full bg-brand hover:bg-brand-dark px-5">Join now</Button>
                ) : (
                  <Button variant="ghost" onClick={() => leave.mutate()} disabled={leave.isPending} className="rounded-full text-gray-600">Withdraw</Button>
                )}
              </>
            ) : (
              <>
                <Button onClick={startJoin} className="rounded-full bg-brand hover:bg-brand-dark px-6">
                  {canJoinNow ? 'Join group' : 'Ask to join'}
                </Button>
                <Button variant="outline" onClick={share} className="rounded-full"><Share2 className="w-4 h-4 mr-1.5" />Share</Button>
              </>
            )}
          </div>

          {!isMember && (
            <p className="mt-3 text-xs text-gray-500">
              {canJoinNow
                ? group.invite_valid || group.invited ? 'You’ve been invited, so you can join straight away.' : 'Anyone with the link can join.'
                : 'An admin approves each request.'}
              {' '}Members share photo updates with the group and can choose to show which city they&rsquo;re in.
            </p>
          )}

          {isMember && (
            <label className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-paper px-4 py-3 cursor-pointer">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-medium text-ink"><MapPin className="w-4 h-4 text-cyan-600" />Show me on the group map</span>
                <span className="block text-xs text-gray-600 mt-0.5">Members see the city you&rsquo;re in (from your public trips) or your home city. Never your exact location.</span>
              </span>
              <Switch checked={!!group.share_location} disabled={shareLocation.isPending} onCheckedChange={(on) => shareLocation.mutate(on)} />
            </label>
          )}
        </section>

        {isMember ? (
          <>
            <div className="flex gap-2 overflow-x-auto -mx-1 px-1" role="tablist">
              {tabs.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-sm border whitespace-nowrap transition-colors',
                    tab === value ? 'bg-ink text-paper border-ink' : 'border-gray-300 text-gray-700 hover:bg-surface',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === 'updates' && <GroupFeed group={group} user={user} isAdmin={isAdmin} onCompose={() => setComposing(true)} />}
            {tab === 'members' && <Members group={group} isAdmin={isAdmin} onChanged={refresh} />}
            {tab === 'invite' && isAdmin && <Invite group={group} onCopy={copy} onChanged={refresh} />}
            {tab === 'settings' && isAdmin && <AdminSettings group={group} onEdit={() => setEditing(true)} />}
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-gray-300 p-8 text-center">
            <Users className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="mt-3 text-ink font-medium">Updates are for members</p>
            <p className="mt-1 text-sm text-gray-600">
              {group.my_status === 'requested' ? 'You’ll see them here once an admin approves your request.' : 'Join to see what members are sharing, and post your own.'}
            </p>
          </div>
        )}
      </div>

      <JoinDialog
        group={group}
        invite={invite}
        open={joining}
        onOpenChange={setJoining}
        onJoined={(next) => {
          refresh();
          if (next.my_status === 'active') setTab('updates');
        }}
      />
      {isMember && <Composer open={composing} onOpenChange={setComposing} groupId={group.id} />}
      {isAdmin && (
        <GroupFormDialog
          open={editing}
          onOpenChange={setEditing}
          group={group}
          onSave={async (form) => {
            const saved = await groupsApi.update(group.id, form);
            toast.success('Saved');
            refresh();
            queryClient.invalidateQueries({ queryKey: ['feed'] });
            if (saved.slug !== slug) navigate(`/g/${saved.slug}`, { replace: true });
          }}
        />
      )}
    </Shell>
  );
}

// Signed-out visitors get the page without the app's sidebar, with a small header.
function Shell({ signedOut, children }) {
  if (!signedOut) return children;
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-gray-200 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto h-16 flex items-center justify-between">
          <a href="/" aria-label="Waldo home"><Logo className="h-8" /></a>
          <a href={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="text-sm font-medium text-ink hover:text-brand">Sign in</a>
        </div>
      </header>
      <main className="px-4 py-8">{children}</main>
    </div>
  );
}

function JoinDialog({ group, invite, open, onOpenChange, onJoined }) {
  const [message, setMessage] = useState('');
  const [shareLocation, setShareLocation] = useState(false);
  const direct = group.join_policy === 'open' || group.invite_valid || group.invited;

  const join = useMutation({
    mutationFn: () => groupsApi.join(group.id, { invite, message, shareLocation }),
    onSuccess: (next) => {
      onOpenChange(false);
      if (next.my_status === 'active') {
        toast.success(`Welcome to ${group.name}`);
      } else {
        toast.success('Request sent. You’ll get an email when an admin approves it.');
        groupsApi.notify('request', group.id).catch(() => {});
      }
      onJoined(next);
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl bg-surface p-5 sm:p-6">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3">
            <GroupIcon group={group} className="w-12 h-12 text-lg" />
            <DialogTitle className="font-display text-2xl font-normal text-ink">{direct ? `Join ${group.name}` : `Ask to join ${group.name}`}</DialogTitle>
          </div>
          <DialogDescription className="pt-2">
            {direct ? 'You’ll see updates members post in the group, and can post your own.' : 'An admin will look at your request. Say who you are so they know.'}
          </DialogDescription>
        </DialogHeader>

        {!direct && (
          <div className="space-y-1.5">
            <Label htmlFor="join-message">Note to the admins <span className="font-normal text-gray-500">(optional)</span></Label>
            <Textarea id="join-message" value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder="Hi, I was in Mr. Smith's homeroom." className="min-h-[80px]" />
          </div>
        )}

        <label className="flex items-start gap-3 rounded-2xl bg-paper p-3 cursor-pointer">
          <Checkbox checked={shareLocation} onCheckedChange={(v) => setShareLocation(!!v)} className="mt-0.5" />
          <span className="text-sm">
            <span className="font-medium text-ink">Show me on the group map</span>
            <span className="block text-gray-600 text-xs mt-0.5">Members see the city you&rsquo;re in, never your exact location. You can turn this off any time.</span>
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => join.mutate()} disabled={join.isPending} className="bg-brand hover:bg-brand-dark rounded-full px-6">
            {join.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : direct ? 'Join' : 'Send request'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GroupFeed({ group, user, isAdmin, onCompose }) {
  const queryClient = useQueryClient();
  const feed = useInfiniteQuery({
    queryKey: ['feed', user?.id, group.id],
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('waldo_feed', { p_before: pageParam, p_limit: PAGE_SIZE, p_group_id: group.id });
      if (error) throw error;
      return data || [];
    },
    initialPageParam: null,
    getNextPageParam: (last) => (last.length === PAGE_SIZE ? last[last.length - 1].created_date : undefined),
  });
  const posts = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);

  const removePost = useMutation({
    mutationFn: (postId) => groupsApi.removePost(group.id, postId),
    onSuccess: () => {
      toast.success('Removed from the group');
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (err) => toast.error(err.message),
  });

  if (feed.isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;
  if (feed.isError) return <p className="text-sm text-gray-500">Couldn&rsquo;t load the group&rsquo;s updates.</p>;
  if (!posts.length) {
    return (
      <div className="rounded-3xl border border-dashed border-gray-300 p-8 text-center">
        <p className="text-ink font-medium">No updates yet</p>
        <p className="mt-1 text-sm text-gray-600">Be the first to share something with the group.</p>
        <Button onClick={onCompose} className="mt-4 bg-brand hover:bg-brand-dark rounded-full px-5"><Plus className="w-4 h-4 mr-1.5" />Post in group</Button>
      </div>
    );
  }
  return (
    <>
      <ul className="space-y-4">
        {posts.map((post) => (
          <li key={`${post.kind}-${post.id}`}>
            <PostCard
              post={{ ...post, groups: (post.groups || []).filter((g) => g.id !== group.id) }}
              user={user}
              groupsLabel="Also in"
              onRemoveFromGroup={isAdmin || post.is_mine ? () => removePost.mutate(post.id) : undefined}
            />
          </li>
        ))}
      </ul>
      {feed.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" className="rounded-full" disabled={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>
            {feed.isFetchingNextPage ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Show older'}
          </Button>
        </div>
      )}
    </>
  );
}

function Members({ group, isAdmin, onChanged }) {
  const { data: members = [], isLoading } = useQuery({
    queryKey: ['groupMembers', group.id],
    queryFn: () => groupsApi.members(group.id),
  });

  const manage = useMutation({
    mutationFn: ({ userId, action }) => groupsApi.manage(group.id, userId, action),
    onSuccess: (_, { userId, action, name }) => {
      const done = {
        approve: `${name} is in`, decline: 'Request declined', remove: `${name} was removed`, block: `${name} was removed and blocked`,
        unblock: `${name} can ask to join again`, make_admin: `${name} is now an admin`, make_member: `${name} is no longer an admin`,
      };
      toast.success(done[action]);
      if (action === 'approve') groupsApi.notify('approved', group.id, { userId }).catch(() => {});
      onChanged();
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;

  const requests = members.filter((m) => m.status === 'requested');
  const active = members.filter((m) => m.status === 'active');
  const blocked = members.filter((m) => m.status === 'blocked');
  const act = (m, action) => manage.mutate({ userId: m.user_id, action, name: m.name });

  return (
    <div className="space-y-6">
      {isAdmin && requests.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-3">Asking to join ({requests.length})</h2>
          <ul className="rounded-2xl border border-amber-200 bg-amber-50/50 divide-y divide-amber-100">
            {requests.map((m) => (
              <li key={m.user_id} className="p-4 flex items-start gap-3">
                <Person member={m} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink truncate">{m.name}</p>
                  {m.message && <p className="mt-1 text-sm text-gray-700 whitespace-pre-line">&ldquo;{m.message}&rdquo;</p>}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Button size="sm" className="rounded-full bg-brand hover:bg-brand-dark" disabled={manage.isPending} onClick={() => act(m, 'approve')}>
                    <UserCheck className="w-4 h-4 mr-1" />Approve
                  </Button>
                  <Button size="icon" variant="ghost" className="rounded-full h-9 w-9" aria-label={`Decline ${m.name}`} disabled={manage.isPending} onClick={() => act(m, 'decline')}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-3">Members ({active.length})</h2>
        <ul className="rounded-2xl border border-gray-200 bg-surface divide-y divide-gray-100">
          {active.map((m) => (
            <li key={m.user_id} className="px-4 py-3 flex items-center gap-3">
              <Person member={m} />
              <p className="min-w-0 flex-1 text-sm text-ink truncate">
                {m.is_me ? 'You' : m.name}
                {m.role === 'admin' && <span className="ml-2 rounded-full bg-brand/10 text-brand px-2 py-0.5 text-[11px] font-medium">Admin</span>}
              </p>
              {isAdmin && !m.is_me && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="rounded-full h-8 w-8" aria-label={`Manage ${m.name}`}><MoreHorizontal className="w-4 h-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {m.role === 'admin'
                      ? <DropdownMenuItem onClick={() => act(m, 'make_member')}>Remove as admin</DropdownMenuItem>
                      : <DropdownMenuItem onClick={() => act(m, 'make_admin')}><ShieldCheck className="w-4 h-4 mr-2" />Make admin</DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => act(m, 'remove')}>Remove from group</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => act(m, 'block')} className="text-red-600 focus:text-red-600">Remove and block</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isAdmin && blocked.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-3">Blocked</h2>
          <ul className="rounded-2xl border border-gray-200 bg-surface divide-y divide-gray-100">
            {blocked.map((m) => (
              <li key={m.user_id} className="px-4 py-3 flex items-center gap-3">
                <Person member={m} />
                <p className="min-w-0 flex-1 text-sm text-gray-600 truncate">{m.name}</p>
                <Button size="sm" variant="ghost" className="rounded-full" onClick={() => act(m, 'unblock')}>Unblock</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Person({ member }) {
  return (
    <Avatar className="w-9 h-9">
      <AvatarImage src={member.avatar} alt="" />
      <AvatarFallback className="bg-ink text-paper text-xs font-semibold">{(member.name || '?').trim().charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

function Invite({ group, onCopy, onChanged }) {
  const [emails, setEmails] = useState('');
  const [note, setNote] = useState('');
  const link = inviteUrl(group);
  const list = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);

  const send = useMutation({
    mutationFn: () => groupsApi.notify('invite', group.id, { emails: list, note }),
    onSuccess: (res) => {
      if (res.sent) toast.success(`Invited ${res.sent} ${res.sent === 1 ? 'person' : 'people'}`);
      if (res.skipped?.length) {
        toast.info(`Skipped ${res.skipped.map((s) => `${s.email} (${s.reason})`).join(', ')}`);
      }
      if (res.sent) {
        setEmails('');
        setNote('');
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const reset = useMutation({
    mutationFn: () => groupsApi.resetInvite(group.id),
    onSuccess: () => {
      toast.success('New invite link made. The old one no longer works.');
      onChanged();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-gray-200 bg-surface p-5">
        <h2 className="font-medium text-ink flex items-center gap-2"><Link2 className="w-4 h-4 text-brand" />Invite link</h2>
        <p className="mt-1 text-sm text-gray-600">
          Anyone with this link joins without waiting for approval. Post it in a group chat or send it to people.
          {group.join_policy === 'request' && ' The group’s plain address still asks for approval.'}
        </p>
        <div className="mt-3 flex gap-2">
          <Input readOnly value={link} onFocus={(e) => e.target.select()} className="bg-paper text-sm" aria-label="Invite link" />
          <Button onClick={() => onCopy(link, 'Invite link')} className="shrink-0 rounded-full"><Copy className="w-4 h-4 mr-1.5" />Copy</Button>
        </div>
        <button type="button" onClick={() => reset.mutate()} disabled={reset.isPending} className="mt-3 inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-ink">
          <RefreshCw className={cn('w-3.5 h-3.5', reset.isPending && 'animate-spin')} />Make a new link (the old one stops working)
        </button>
      </section>

      <section className="rounded-3xl border border-gray-200 bg-surface p-5">
        <h2 className="font-medium text-ink flex items-center gap-2"><Mail className="w-4 h-4 text-brand" />Invite by email</h2>
        <p className="mt-1 text-sm text-gray-600">Each person gets an email from you with a link that lets them straight in.</p>
        <div className="mt-3 space-y-3">
          <Textarea
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder="Email addresses, separated by commas or new lines"
            className="min-h-[70px] bg-paper"
            aria-label="Email addresses"
          />
          <Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" className="min-h-[70px] bg-paper" aria-label="Note" />
          <div className="flex justify-end">
            <Button onClick={() => send.mutate()} disabled={!list.length || send.isPending} className="rounded-full bg-brand hover:bg-brand-dark px-6">
              {send.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : `Send ${list.length > 1 ? `${list.length} invites` : 'invite'}`}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function AdminSettings({ group, onEdit }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');

  const remove = useMutation({
    mutationFn: () => groupsApi.remove(group.id),
    onSuccess: () => {
      toast.success(`${group.name} was deleted`);
      queryClient.invalidateQueries({ queryKey: ['myGroups'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      navigate('/Groups');
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-gray-200 bg-surface p-5">
        <h2 className="font-medium text-ink flex items-center gap-2"><Settings className="w-4 h-4 text-brand" />Group details</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-gray-500">Address</dt><dd className="text-ink truncate">{groupUrl(group).replace(/^https?:\/\//, '')}</dd>
          <dt className="text-gray-500">Who can find it</dt><dd className="text-ink">{group.visibility === 'public' ? 'Anyone, in group search' : 'Only people with the link'}</dd>
          <dt className="text-gray-500">Joining</dt><dd className="text-ink">{group.join_policy === 'open' ? 'Anyone with the link' : 'Admins approve requests'}</dd>
        </dl>
        <Button variant="outline" onClick={onEdit} className="mt-4 rounded-full"><Pencil className="w-4 h-4 mr-1.5" />Edit group</Button>
      </section>

      <section className="rounded-3xl border border-red-200 bg-surface p-5">
        <h2 className="font-medium text-red-700 flex items-center gap-2"><Trash2 className="w-4 h-4" />Delete group</h2>
        <p className="mt-1 text-sm text-gray-600">Removes the group for everyone. Updates posted in it stay with the people who posted them, and anything emailed stays emailed.</p>
        {confirming ? (
          <div className="mt-3 space-y-2">
            <Label htmlFor="confirm-delete" className="text-sm">Type the group&rsquo;s name to confirm</Label>
            <Input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={group.name} />
            <div className="flex gap-2">
              <Button variant="destructive" className="rounded-full" disabled={typed.trim() !== group.name.trim() || remove.isPending} onClick={() => remove.mutate()}>
                {remove.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete forever'}
              </Button>
              <Button variant="ghost" onClick={() => { setConfirming(false); setTyped(''); }}>Cancel</Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="mt-3 rounded-full text-red-700 border-red-200 hover:bg-red-50" onClick={() => setConfirming(true)}>Delete group</Button>
        )}
      </section>
    </div>
  );
}
