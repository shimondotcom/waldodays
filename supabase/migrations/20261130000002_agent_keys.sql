-- Personal keys that let an AI assistant (Claude, ChatGPT...) read the owner's
-- Waldo data through the MCP server (supabase/functions/mcp). Only a SHA-256
-- hash of each key is stored; the key itself is shown to the owner once.
-- Server-side only: row level security is on and there are no policies, so the
-- website manages keys through the agentKeys function.

create table public.agent_keys (
  id text primary key default public.waldo_new_id(),
  user_id text not null references public.users(id) on delete cascade,
  name text not null,
  key_hash text not null unique,
  key_prefix text not null,
  created_date timestamptz not null default now(),
  last_used_date timestamptz,
  revoked_date timestamptz
);
create index on public.agent_keys (user_id);

alter table public.agent_keys enable row level security;
grant select, insert, update, delete on public.agent_keys to service_role;
