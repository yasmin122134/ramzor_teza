-- רמזור תזה: יומן אישי בענן
-- 1. צרו פרויקט ב־Supabase.
-- 2. הדביקו את הקובץ הזה ב־SQL Editor והריצו. אפשר להריץ שוב בבטחה.
-- 3. Authentication → URL Configuration: הוסיפו את כתובת האתר ב־Vercel וגם http://127.0.0.1:5173
-- 4. העתיקו את Project URL ואת מפתח ה־anon אל .env.local ואל משתני הסביבה ב־Vercel:
--      VITE_SUPABASE_URL
--      VITE_SUPABASE_ANON_KEY

create table if not exists public.daily_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  is_thesis_day boolean not null,
  work_mix jsonb not null,
  daily_goal text not null default '',
  output_score numeric,
  execution_score numeric,
  research_drive_score numeric,
  effective_hours numeric not null,
  quality_idle_hours numeric not null,
  bad_idle_hours numeric not null,
  balance_score smallint,
  balance_tags text[] not null default '{}',
  notes text not null default '',
  next_step_breadcrumb text not null default '',
  work_location text not null,
  social_context text not null,
  sleep_hours numeric not null default 7,
  updated_at timestamptz not null default now(),
  primary key (user_id, date),
  constraint daily_entries_location_check check (
    work_location in ('matlam_my_room', 'lab', 'other_room', 'batza', 'home_other')
  ),
  constraint daily_entries_social_check check (
    social_context in ('alone', 'body_doubling', 'collaborative')
  ),
  constraint daily_entries_output_check check (output_score is null or (output_score >= 0 and output_score <= 4)),
  constraint daily_entries_execution_check check (execution_score is null or execution_score in (0, 1, 2, 3)),
  constraint daily_entries_research_check check (research_drive_score is null or research_drive_score in (0, 0.5, 1)),
  constraint daily_entries_balance_check check (balance_score is null or balance_score between 0 and 2),
  constraint daily_entries_hours_check check (
    effective_hours between 0 and 16
    and quality_idle_hours between 0 and 16
    and bad_idle_hours between 0 and 16
  ),
  constraint daily_entries_sleep_check check (sleep_hours between 0 and 10)
);

create table if not exists public.week_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_id date not null,
  target_weekly_hours numeric not null,
  top_achievement text not null default '',
  bottleneck text not null default '',
  next_first_step text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, week_id),
  constraint week_records_target_check check (target_weekly_hours between 1 and 80)
);

alter table public.daily_entries enable row level security;
alter table public.week_records enable row level security;

drop policy if exists daily_entries_owner on public.daily_entries;
create policy daily_entries_owner on public.daily_entries
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists week_records_owner on public.week_records;
create policy week_records_owner on public.week_records
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.daily_entries to authenticated;
grant select, insert, update, delete on public.week_records to authenticated;

alter table public.daily_entries add column if not exists sleep_hours numeric not null default 7;
alter table public.daily_entries drop constraint if exists daily_entries_sleep_check;
alter table public.daily_entries add constraint daily_entries_sleep_check check (sleep_hours between 0 and 10);

alter table public.daily_entries add column if not exists execution_score numeric;
alter table public.daily_entries add column if not exists research_drive_score numeric;
alter table public.daily_entries alter column output_score type numeric using output_score::numeric;
alter table public.daily_entries drop constraint if exists daily_entries_output_check;
alter table public.daily_entries add constraint daily_entries_output_check check (output_score is null or (output_score >= 0 and output_score <= 4));
alter table public.daily_entries drop constraint if exists daily_entries_execution_check;
alter table public.daily_entries add constraint daily_entries_execution_check check (execution_score is null or execution_score in (0, 1, 2, 3));
alter table public.daily_entries drop constraint if exists daily_entries_research_check;
alter table public.daily_entries add constraint daily_entries_research_check check (research_drive_score is null or research_drive_score in (0, 0.5, 1));

-- מפקדים: פרופיל, בקשת מינוי, צפייה בלבד והערות על השבוע.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_email_key on public.profiles (lower(email));

create table if not exists public.commander_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  commander_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint commander_links_pair unique (owner_id, commander_id),
  constraint commander_links_status_check check (status in ('pending', 'approved', 'rejected')),
  constraint commander_links_distinct_check check (owner_id <> commander_id)
);

create index if not exists commander_links_commander_idx on public.commander_links (commander_id);

create table if not exists public.week_comments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  commander_id uuid not null references auth.users (id) on delete cascade,
  week_id date not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint week_comments_body_check check (char_length(body) between 1 and 2000)
);

create index if not exists week_comments_owner_week_idx on public.week_comments (owner_id, week_id);

alter table public.profiles enable row level security;
alter table public.commander_links enable row level security;
alter table public.week_comments enable row level security;

drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles
  for all
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists commander_links_read on public.commander_links;
create policy commander_links_read on public.commander_links
  for select
  to authenticated
  using (auth.uid() = owner_id or auth.uid() = commander_id);

drop policy if exists week_comments_read on public.week_comments;
create policy week_comments_read on public.week_comments
  for select
  to authenticated
  using (auth.uid() = owner_id or auth.uid() = commander_id);

drop policy if exists week_comments_insert on public.week_comments;
create policy week_comments_insert on public.week_comments
  for insert
  to authenticated
  with check (
    commander_id = auth.uid()
    and exists (
      select 1 from public.commander_links
      where commander_links.owner_id = week_comments.owner_id
        and commander_links.commander_id = auth.uid()
        and commander_links.status = 'approved'
    )
  );

drop policy if exists week_comments_delete on public.week_comments;
create policy week_comments_delete on public.week_comments
  for delete
  to authenticated
  using (commander_id = auth.uid());

drop policy if exists daily_entries_commander_read on public.daily_entries;
create policy daily_entries_commander_read on public.daily_entries
  for select
  to authenticated
  using (
    exists (
      select 1 from public.commander_links
      where commander_links.owner_id = daily_entries.user_id
        and commander_links.commander_id = auth.uid()
        and commander_links.status = 'approved'
    )
  );

drop policy if exists week_records_commander_read on public.week_records;
create policy week_records_commander_read on public.week_records
  for select
  to authenticated
  using (
    exists (
      select 1 from public.commander_links
      where commander_links.owner_id = week_records.user_id
        and commander_links.commander_id = auth.uid()
        and commander_links.status = 'approved'
    )
  );

grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.commander_links to authenticated;
grant select, insert, delete on public.week_comments to authenticated;

create or replace function public.handle_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null or btrim(new.email) = '' then
    return new;
  end if;
  insert into public.profiles (id, email, updated_at)
  values (new.id, new.email, now())
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_profile on auth.users;
create trigger on_auth_user_profile
  after insert or update of email on auth.users
  for each row execute function public.handle_profile();

insert into public.profiles (id, email)
select id, email from auth.users
where email is not null and btrim(email) <> ''
on conflict (id) do update set email = excluded.email, updated_at = now();

create or replace function public.request_commander(owner_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
  existing public.commander_links%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select id into owner
  from public.profiles
  where lower(email) = lower(btrim(owner_email))
  limit 1;
  if owner is null then
    return 'missing';
  end if;
  if owner = auth.uid() then
    return 'self';
  end if;
  select * into existing
  from public.commander_links
  where owner_id = owner and commander_id = auth.uid();
  if not found then
    insert into public.commander_links (owner_id, commander_id, status)
    values (owner, auth.uid(), 'pending');
    return 'requested';
  end if;
  if existing.status = 'approved' then
    return 'approved';
  end if;
  if existing.status = 'pending' then
    return 'pending';
  end if;
  update public.commander_links
  set status = 'pending', updated_at = now()
  where id = existing.id;
  return 'requested';
end;
$$;

create or replace function public.respond_commander(request_id uuid, decision text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  updated int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if decision not in ('approved', 'rejected') then
    raise exception 'invalid decision';
  end if;
  update public.commander_links
  set status = decision, updated_at = now()
  where id = request_id
    and owner_id = auth.uid()
    and (
      (status = 'pending' and decision in ('approved', 'rejected'))
      or (status = 'approved' and decision = 'rejected')
    );
  get diagnostics updated = row_count;
  if updated = 0 then
    raise exception 'request not found';
  end if;
end;
$$;

create or replace function public.list_commander_links()
returns table (
  id uuid,
  owner_id uuid,
  commander_id uuid,
  owner_email text,
  commander_email text,
  status text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.owner_id, l.commander_id, o.email, c.email, l.status, l.created_at
  from public.commander_links l
  join public.profiles o on o.id = l.owner_id
  join public.profiles c on c.id = l.commander_id
  where l.owner_id = auth.uid() or l.commander_id = auth.uid();
$$;

create or replace function public.list_week_comments(target_owner uuid)
returns table (
  id uuid,
  owner_id uuid,
  commander_id uuid,
  commander_email text,
  week_id date,
  body text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if auth.uid() <> target_owner and not exists (
    select 1 from public.commander_links
    where owner_id = target_owner
      and commander_id = auth.uid()
      and status = 'approved'
  ) then
    raise exception 'not allowed';
  end if;
  return query
  select c.id, c.owner_id, c.commander_id, coalesce(p.email, ''), c.week_id, c.body, c.created_at
  from public.week_comments c
  left join public.profiles p on p.id = c.commander_id
  where c.owner_id = target_owner
  order by c.created_at;
end;
$$;

revoke all on function public.request_commander(text) from public;
revoke all on function public.respond_commander(uuid, text) from public;
revoke all on function public.list_commander_links() from public;
revoke all on function public.list_week_comments(uuid) from public;
grant execute on function public.request_commander(text) to authenticated;
grant execute on function public.respond_commander(uuid, text) to authenticated;
grant execute on function public.list_commander_links() to authenticated;
grant execute on function public.list_week_comments(uuid) to authenticated;
