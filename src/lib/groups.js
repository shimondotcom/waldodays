// Groups in the browser: thin wrappers over the waldo_group_* database
// functions (supabase/migrations/20261208000001_groups.sql) and the labels the
// pages share.
import { useQuery } from '@tanstack/react-query';
import { supabase, waldo } from '@/api/waldoClient';

export const GROUP_CATEGORIES = [
  ['community', 'Community'],
  ['school', 'School'],
  ['family', 'Family'],
  ['friends', 'Friends'],
  ['team', 'Team'],
  ['sports', 'Sports'],
  ['fan_club', 'Fan club'],
  ['religious', 'Religious'],
  ['work', 'Work'],
  ['social', 'Social'],
  ['other', 'Other'],
];
export const categoryLabel = (value) => GROUP_CATEGORIES.find(([v]) => v === value)?.[1] || 'Group';

export const VISIBILITY_OPTIONS = [
  ['public', 'Public', 'Anyone can find it in group search.'],
  ['unlisted', 'Unlisted', 'Only people with the link can find it.'],
];
export const JOIN_OPTIONS = [
  ['request', 'Admins approve', 'People ask to join and an admin says yes. Your invite link skips the wait.'],
  ['open', 'Anyone can join', 'Anyone with the link joins straight away.'],
];

export const groupPath = (group) => `/g/${group.slug}`;
export const groupUrl = (group) => `${window.location.origin}${groupPath(group)}`;
export const inviteUrl = (group) => `${groupUrl(group)}?invite=${group.invite_code}`;

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}

export const groupsApi = {
  get: (slug, invite) => rpc('waldo_group_get', { p_slug: slug, p_invite: invite || null }),
  mine: () => rpc('waldo_my_groups'),
  search: (query) => rpc('waldo_group_search', { p_query: query || '', p_limit: 30 }),
  members: (groupId) => rpc('waldo_group_members', { p_group_id: groupId }),
  create: (g) => rpc('waldo_group_create', {
    p_name: g.name, p_description: g.description, p_icon: g.icon,
    p_category: g.category, p_visibility: g.visibility, p_join_policy: g.join_policy,
  }),
  update: (groupId, patch) => rpc('waldo_group_update', { p_group_id: groupId, p_patch: patch }),
  resetInvite: (groupId) => rpc('waldo_group_reset_invite', { p_group_id: groupId }),
  remove: (groupId) => rpc('waldo_group_delete', { p_group_id: groupId }),
  join: (groupId, { invite, message, shareLocation } = {}) => rpc('waldo_group_join', {
    p_group_id: groupId, p_invite: invite || null, p_message: message || null, p_share_location: !!shareLocation,
  }),
  leave: (groupId) => rpc('waldo_group_leave', { p_group_id: groupId }),
  setMySettings: (groupId, { shareLocation }) => rpc('waldo_group_set_my_settings', { p_group_id: groupId, p_share_location: !!shareLocation }),
  manage: (groupId, userId, action) => rpc('waldo_group_manage_member', { p_group_id: groupId, p_user_id: userId, p_action: action }),
  removePost: (groupId, postId) => rpc('waldo_group_remove_post', { p_group_id: groupId, p_post_id: postId }),
  locations: () => rpc('waldo_group_locations'),
  notify: async (action, groupId, extra = {}) => (await waldo.functions.invoke('groupNotify', { action, groupId, ...extra })).data,
};

// Shared React Query options, so every page reads the same cache and Layout
// can load them in the background after sign-in (the Groups tab then opens
// with data). Joining, leaving or creating a group invalidates ['myGroups'].
export const myGroupsQuery = (userId) => ({
  queryKey: ['myGroups', userId],
  queryFn: groupsApi.mine,
  staleTime: 60_000,
});
// Join requests waiting on the signed-in user across the groups they run;
// drives the badge on the nav and the Groups switch.
export function usePendingGroupRequests(userId) {
  const { data: mine = [] } = useQuery({ ...myGroupsQuery(userId), enabled: !!userId });
  return mine.reduce((n, g) => n + (g.my_role === 'admin' ? g.pending_count || 0 : 0), 0);
}

export const groupSearchQuery = (query = '') => ({
  queryKey: ['groupSearch', query],
  queryFn: () => groupsApi.search(query),
  staleTime: 60_000,
});
