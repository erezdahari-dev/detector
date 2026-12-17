-- יומן גלאי — מבנה מסד הנתונים והרשאות (Supabase)
-- מריצים פעם אחת: Supabase → SQL Editor → New query → מדביקים את כל הקובץ → Run

-- 1. סנכרון פרטי: כל משתמש רואה ומשנה רק את הרשומות שלו
create table if not exists public.items (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  store text not null check (store in ('sites','pois','finds','tracks','zones')),
  id text not null,
  data jsonb not null default '{}'::jsonb,
  photo_path text,
  deleted boolean not null default false,
  updated bigint not null,
  primary key (owner, store, id)
);
alter table public.items enable row level security;
drop policy if exists items_owner on public.items;
create policy items_owner on public.items
  for all to authenticated
  using (owner = auth.uid())
  with check (owner = auth.uid());

-- 2. קבוצות חברים
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  join_code text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 10),
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create or replace function public.is_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid());
$$;
revoke all on function public.is_member(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated;

drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated using (public.is_member(id) or owner = auth.uid());
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated with check (owner = auth.uid());
drop policy if exists groups_owner_change on public.groups;
create policy groups_owner_change on public.groups for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists groups_owner_delete on public.groups;
create policy groups_owner_delete on public.groups for delete to authenticated using (owner = auth.uid());

drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members for select to authenticated using (public.is_member(group_id));
drop policy if exists members_leave on public.group_members;
create policy members_leave on public.group_members for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.groups g where g.id = group_id and g.owner = auth.uid()));

-- יוצר הקבוצה מצטרף אליה אוטומטית
create or replace function public.add_owner_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_members (group_id, user_id, display_name)
  values (new.id, new.owner, coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() ->> 'email'))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists groups_add_owner on public.groups;
create trigger groups_add_owner after insert on public.groups for each row execute function public.add_owner_member();

-- הצטרפות לקבוצה רק עם קוד הזמנה
create or replace function public.join_group(code text)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from public.groups where join_code = lower(trim(code));
  if g.id is null then raise exception 'invalid code'; end if;
  insert into public.group_members (group_id, user_id, display_name)
  values (g.id, auth.uid(), coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() ->> 'email'))
  on conflict do nothing;
  return g;
end $$;
revoke all on function public.join_group(text) from public;
grant execute on function public.join_group(text) to authenticated;

-- 3. תוכן משותף לקבוצה (ממצאים עם מיקום מעוגל, אתרים, נקודות ואזורים)
create table if not exists public.shared (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('find','site','poi','zone')),
  data jsonb not null,
  photo_path text,
  created_at timestamptz not null default now()
);
alter table public.shared enable row level security;
drop policy if exists shared_select on public.shared;
create policy shared_select on public.shared for select to authenticated using (public.is_member(group_id));
drop policy if exists shared_insert on public.shared;
create policy shared_insert on public.shared for insert to authenticated with check (owner = auth.uid() and public.is_member(group_id));
drop policy if exists shared_delete on public.shared;
create policy shared_delete on public.shared for delete to authenticated using (owner = auth.uid());

-- 4. תמונות: דלי פרטי. <user-id>/... רק לבעלים, groups/<group-id>/... לחברי הקבוצה
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists photos_own on storage.objects;
create policy photos_own on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists photos_group_read on storage.objects;
create policy photos_group_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = 'groups'
         and public.is_member(((storage.foldername(name))[2])::uuid));
drop policy if exists photos_group_write on storage.objects;
create policy photos_group_write on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = 'groups'
              and public.is_member(((storage.foldername(name))[2])::uuid));

-- 5. הרשאות טבלה למשתמשים מחוברים (בפרויקטים חדשים הן לא ניתנות אוטומטית). RLS ממשיך לקבוע אילו שורות כל משתמש רואה.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant select, insert, delete on public.shared to authenticated;
revoke all on public.items, public.groups, public.group_members, public.shared from anon;
-- הקשחה: בלי TRUNCATE (עוקף RLS), ופונקציית הטריגר לא נגישה דרך ה-API
revoke truncate, references, trigger on public.items, public.groups, public.group_members, public.shared from authenticated;
revoke execute on function public.add_owner_member() from public, anon, authenticated;
revoke execute on function public.is_member(uuid) from anon;
revoke execute on function public.join_group(text) from anon;

-- 6. רשימת מורשים: רק כתובות מייל ברשימה יכולות לגבות, לסנכרן ולשתף.
--    את המנהל הראשון מוסיפים ידנית: insert into public.allowed_users (email, is_admin) values ('you@example.com', true);
create table if not exists public.allowed_users (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  is_admin boolean not null default false,
  added_by uuid default auth.uid(),
  added_at timestamptz not null default now()
);
alter table public.allowed_users enable row level security;
create or replace function public.is_allowed() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_users where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_users where email = lower(coalesce(auth.jwt() ->> 'email', '')) and is_admin);
$$;
revoke all on function public.is_allowed() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_allowed() to authenticated;
grant execute on function public.is_admin() to authenticated;
drop policy if exists allowed_select on public.allowed_users;
create policy allowed_select on public.allowed_users for select to authenticated using (public.is_admin() or email = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists allowed_insert on public.allowed_users;
create policy allowed_insert on public.allowed_users for insert to authenticated with check (public.is_admin());
drop policy if exists allowed_delete on public.allowed_users;
create policy allowed_delete on public.allowed_users for delete to authenticated using (public.is_admin() and email <> lower(coalesce(auth.jwt() ->> 'email', '')));
grant select, insert, delete on public.allowed_users to authenticated;
revoke all on public.allowed_users from anon;
-- וכל מדיניות נתונים דורשת גם is_allowed():
drop policy if exists items_owner on public.items;
create policy items_owner on public.items for all to authenticated using (owner = auth.uid() and public.is_allowed()) with check (owner = auth.uid() and public.is_allowed());
drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated using (public.is_allowed() and (public.is_member(id) or owner = auth.uid()));
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated with check (owner = auth.uid() and public.is_allowed());
drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members for select to authenticated using (public.is_allowed() and public.is_member(group_id));
drop policy if exists shared_select on public.shared;
create policy shared_select on public.shared for select to authenticated using (public.is_allowed() and public.is_member(group_id));
drop policy if exists shared_insert on public.shared;
create policy shared_insert on public.shared for insert to authenticated with check (owner = auth.uid() and public.is_allowed() and public.is_member(group_id));
create or replace function public.join_group(code text) returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null or not public.is_allowed() then raise exception 'not allowed'; end if;
  select * into g from public.groups where join_code = lower(trim(code));
  if g.id is null then raise exception 'invalid code'; end if;
  insert into public.group_members (group_id, user_id, display_name)
  values (g.id, auth.uid(), coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', auth.jwt() ->> 'email')) on conflict do nothing;
  return g;
end $$;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
drop policy if exists photos_own on storage.objects;
create policy photos_own on storage.objects for all to authenticated
  using (bucket_id = 'photos' and public.is_allowed() and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and public.is_allowed() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists photos_group_read on storage.objects;
create policy photos_group_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_allowed() and (storage.foldername(name))[1] = 'groups' and public.is_member(((storage.foldername(name))[2])::uuid));
drop policy if exists photos_group_write on storage.objects;
create policy photos_group_write on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_allowed() and (storage.foldername(name))[1] = 'groups' and public.is_member(((storage.foldername(name))[2])::uuid));

-- 7. בקשות הצטרפות: משתמש לא מאושר שולח בקשה, והמנהל מאשר או דוחה
create table if not exists public.access_requests (
  email text primary key check (email = lower(email)),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 100),
  message text check (char_length(message) <= 300),
  created_at timestamptz not null default now()
);
alter table public.access_requests enable row level security;
drop policy if exists req_insert on public.access_requests;
create policy req_insert on public.access_requests for insert to authenticated
  with check (user_id = auth.uid() and email = lower(coalesce(auth.jwt() ->> 'email', '')) and not public.is_allowed());
drop policy if exists req_select on public.access_requests;
create policy req_select on public.access_requests for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists req_delete on public.access_requests;
create policy req_delete on public.access_requests for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select, insert, delete on public.access_requests to authenticated;
revoke all on public.access_requests from anon;

-- 8. לייקים ותגובות בפיד הקבוצה
create or replace function public.shared_group(sid uuid) returns uuid language sql stable security definer set search_path = public as $$
  select group_id from public.shared where id = sid;
$$;
revoke all on function public.shared_group(uuid) from public, anon;
grant execute on function public.shared_group(uuid) to authenticated;
create table if not exists public.reactions (
  shared_id uuid not null references public.shared(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (shared_id, user_id));
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  shared_id uuid not null references public.shared(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 100),
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now());
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
create policy reactions_select on public.reactions for select to authenticated using (public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy reactions_insert on public.reactions for insert to authenticated with check (user_id = auth.uid() and public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());
create policy comments_select on public.comments for select to authenticated using (public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy comments_insert on public.comments for insert to authenticated with check (user_id = auth.uid() and public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy comments_delete on public.comments for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.reactions, public.comments to authenticated;
revoke all on public.reactions, public.comments from anon;
create index if not exists reactions_shared_idx on public.reactions(shared_id);
create index if not exists comments_shared_idx on public.comments(shared_id);
create index if not exists shared_group_idx on public.shared(group_id, created_at desc);

-- 9. גרסה 3: אישורי בעלים (store=permits), מיקום חי וצ'ק־אין, מכסת זיהוי AI
alter table public.items drop constraint if exists items_store_check;
alter table public.items add constraint items_store_check check (store in ('sites','pois','finds','tracks','zones','permits'));
create table if not exists public.live_locations (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 100), site_name text check (char_length(site_name) <= 100),
  lat double precision, lng double precision, acc real, updated_at timestamptz not null default now(),
  sharing boolean not null default false, share_group boolean not null default false);
alter table public.live_locations enable row level security;
create or replace function public.shares_group_with(other uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id where a.user_id = auth.uid() and b.user_id = other);
$$;
revoke all on function public.shares_group_with(uuid) from public, anon;
grant execute on function public.shares_group_with(uuid) to authenticated;
create policy live_own on public.live_locations for all to authenticated using (user_id = auth.uid() and public.is_allowed()) with check (user_id = auth.uid() and public.is_allowed());
create policy live_group on public.live_locations for select to authenticated using (sharing and share_group and updated_at > now() - interval '3 hours' and public.is_allowed() and public.shares_group_with(user_id));
revoke all on public.live_locations from anon;
grant select, insert, update, delete on public.live_locations to authenticated;
create table if not exists public.live_tokens (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token text not null unique check (char_length(token) >= 20), due_at timestamptz);
alter table public.live_tokens enable row level security;
create policy tokens_own on public.live_tokens for all to authenticated using (user_id = auth.uid() and public.is_allowed()) with check (user_id = auth.uid() and public.is_allowed());
revoke all on public.live_tokens from anon;
grant select, insert, update, delete on public.live_tokens to authenticated;
create or replace function public.watch_location(t text)
returns table (display_name text, site_name text, lat double precision, lng double precision, acc real, updated_at timestamptz, due_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.display_name, l.site_name, l.lat, l.lng, l.acc, l.updated_at, k.due_at
  from public.live_tokens k join public.live_locations l on l.user_id = k.user_id where k.token = t and char_length(t) >= 20 and l.sharing;
$$;
revoke all on function public.watch_location(text) from public;
grant execute on function public.watch_location(text) to anon, authenticated;
create table if not exists public.ai_usage (user_id uuid not null references auth.users(id) on delete cascade, day date not null default current_date, n int not null default 0, primary key (user_id, day));
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
create or replace function public.bump_ai_usage() returns int language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if auth.uid() is null or not public.is_allowed() then raise exception 'not allowed'; end if;
  insert into public.ai_usage (user_id, day, n) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set n = public.ai_usage.n + 1 returning n into c;
  return c;
end $$;
revoke all on function public.bump_ai_usage() from public, anon;
grant execute on function public.bump_ai_usage() to authenticated;
-- פונקציית הזיהוי: supabase/functions/identify (דורשת סוד ANTHROPIC_API_KEY)

-- 10. בקשת עזרה בזיהוי: בעל השיתוף יכול לעדכן את התוכן (לסמן "זוהה")
create policy shared_update on public.shared for update to authenticated
  using (owner = auth.uid() and public.is_allowed())
  with check (owner = auth.uid() and public.is_allowed() and public.is_member(group_id));
grant update (data) on public.shared to authenticated;

-- 11. v4: יציאות קבוצתיות, לוח "אבד לי" ואישורי הגעה
alter table public.shared drop constraint if exists shared_kind_check;
alter table public.shared add constraint shared_kind_check check (kind in ('find','site','poi','zone','event','lost'));
create table if not exists public.rsvps (
  shared_id uuid not null references public.shared(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null check (status in ('yes','car','ride','no')),
  seats int check (seats between 0 and 8),
  display_name text check (char_length(display_name) <= 100),
  updated_at timestamptz not null default now(),
  primary key (shared_id, user_id));
alter table public.rsvps enable row level security;
create policy rsvps_select on public.rsvps for select to authenticated using (public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy rsvps_insert on public.rsvps for insert to authenticated with check (user_id = auth.uid() and public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy rsvps_update on public.rsvps for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_allowed() and public.is_member(public.shared_group(shared_id)));
create policy rsvps_delete on public.rsvps for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.rsvps to authenticated;
revoke all on public.rsvps from anon;

-- 12. v8: מסלולים משותפים לכיסוי קבוצתי ולאתגר החודשי
alter table public.shared drop constraint if exists shared_kind_check;
alter table public.shared add constraint shared_kind_check check (kind in ('find','site','poi','zone','event','lost','track'));

-- 13. v9: העלאה יכול למחוק תמונה ששיתף בקבוצה; ניקוי מיקום חי שהסתיים
drop policy if exists photos_group_delete on storage.objects;
create policy photos_group_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = 'groups' and owner_id = auth.uid()::text);
update public.live_locations set lat = null, lng = null, acc = null, share_group = false where sharing = false;

-- 14. v10: מחיקת חשבון עצמית (זכות למחיקה). קבוצות שהמשתמש פתח עוברות לחבר הוותיק ביותר.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid(); em text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select lower(email) into em from auth.users where id = uid;
  if exists (select 1 from public.allowed_users where lower(email) = em and is_admin)
     and (select count(*) from public.allowed_users where is_admin) <= 1 then
    raise exception 'last_admin';
  end if;
  update public.groups g set owner = (select m.user_id from public.group_members m where m.group_id = g.id and m.user_id <> uid order by m.joined_at nulls last limit 1)
   where g.owner = uid and exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id <> uid);
  delete from public.access_requests where user_id = uid or lower(email) = em;
  delete from public.allowed_users where lower(email) = em;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 15. v11: Web Push. Secrets live in schema "private" (not exposed by the API).
--     The VAPID key pair is generated by the "push" edge function on first call and never leaves the database.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, value text not null);
revoke all on private.app_secrets from public, anon, authenticated;
insert into private.app_secrets(name, value) values ('hook', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (name) do nothing;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 20 and 1000 and endpoint like 'https://%'),
  p256dh text not null check (length(p256dh) between 40 and 200),
  auth text not null check (length(auth) between 10 and 100),
  prefs jsonb not null default '{}'::jsonb,
  lang text not null default 'he' check (lang in ('he','en','ru')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
create policy push_sub_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_sub_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
create table if not exists public.push_state (user_id uuid primary key references auth.users(id) on delete cascade, due_sent_for timestamptz, test_at timestamptz);
alter table public.push_state enable row level security; -- server only

-- RPCs: push_subscribe, push_prefs, push_public_key (authenticated), push_test (authenticated, 1/min),
-- push_secret / push_store_vapid (service_role only). See migrations v11_web_push, v12_push_test, v13_push_grants.
-- Triggers: after insert on shared (find/event/lost) and comments -> private.push_call() -> edge function "push" (pg_net, secret header).
-- Cron: 'push-due' every 5 minutes -> private.push_due_tick(): overdue return time while live location is shared.
grant select on public.shared, public.group_members, public.comments, public.live_tokens, public.live_locations to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select, insert, update on public.push_state to service_role;
grant select, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;
revoke all on public.push_state from anon, authenticated;

-- ===== 16. group challenges (v14_group_challenges): the group owner sets challenges with a start and an end =====
-- see the migration in the Supabase project; table public.group_challenges, function is_group_owner, limit trigger (30 open per group)

-- ===== 17. groups.auto_challenge (v15): the manager can turn off the automatic monthly challenge =====
alter table public.groups add column if not exists auto_challenge boolean not null default true;

-- ===== 18. join on approval (v16): an access request remembers the invite code; approving the user adds them to that group =====
alter table public.access_requests add column if not exists join_code text check (join_code is null or join_code ~ '^[A-Za-z0-9_-]{4,40}$');
-- private.join_on_approve(): trigger after insert on public.allowed_users -> group_members row for the request's join_code (see migration v16_join_on_approve)

-- ===== 19. group join requests (v17): joining with a code waits for the group owner =====
-- table public.group_requests (group_id, user_id, email, display_name, group_name, created_at); select/delete: the requester or the group owner
-- join_group(code): owner/member -> the group; anyone else -> a pending row in group_requests
-- approve_group_request(gid, uid): owner only -> allowed_users (email) + group_members, request removed (see migration v17_group_join_requests)

-- ===== 20. user management in the Group tab (v18) =====
-- admin_users(): admin only -> every email (signed up / approved / requested) with its groups
-- add_member_by_email(gid, mail): group owner -> approves the user and adds them to the group (returns 'no_user' if they never signed in)
