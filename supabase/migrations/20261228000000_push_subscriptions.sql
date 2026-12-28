-- Web Push subscriptions (one row per device/browser per account).
-- The server sender reads this table with the service role; clients only ever
-- see and manage their own rows.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  lang text not null default 'en',
  prefs jsonb not null default '{"nudge":true,"payment":true,"approval":true,"trip":true,"milestone":true}'::jsonb,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subscriptions_select on public.push_subscriptions;
create policy push_subscriptions_select on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists push_subscriptions_update on public.push_subscriptions;
create policy push_subscriptions_update on public.push_subscriptions
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists push_subscriptions_delete on public.push_subscriptions;
create policy push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated
  using (user_id = auth.uid());

-- Registering a subscription works even when the same browser was previously
-- bound to another uid (anonymous -> Google link, or a fresh session): the
-- endpoint belongs to this browser, so move it to the caller's uid.
create or replace function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_lang text default 'en',
  p_prefs jsonb default '{}'::jsonb,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if coalesce(trim(p_endpoint), '') = ''
    or coalesce(trim(p_p256dh), '') = ''
    or coalesce(trim(p_auth), '') = '' then
    raise exception 'invalid subscription';
  end if;

  delete from public.push_subscriptions where endpoint = p_endpoint;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, lang, prefs, user_agent, updated_at)
  values (
    auth.uid(),
    p_endpoint,
    p_p256dh,
    p_auth,
    left(coalesce(p_lang, 'en'), 8),
    coalesce(p_prefs, '{}'::jsonb),
    left(p_user_agent, 400),
    now()
  );
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text, jsonb, text) to authenticated;
