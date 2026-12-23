-- ============================================================================
-- ONE LINE, ONE WORLD — Supabase schema (0원 Free Tier, no credit card)
-- ============================================================================
-- Run this whole file once in: Supabase Dashboard → SQL Editor → New query → Run.
--
-- What it sets up:
--   1. notes      — one row per pinned sentence (max 180 chars, 7 themes, 6 colours)
--   2. reactions  — one heart per visitor per note (unique)
--   3. reports    — one anonymous report per visitor per note (unique)
--   4. Triggers   — 30-second cooldown + 30 notes/day per visitor;
--                   a note is auto-hidden (hidden = true) at 3 reports
--   5. View       — notes_public (safe public read model, never exposes visitor_id)
--   6. Permissions— anon may only INSERT into the 3 tables and SELECT the view.
--                   There is NO update or delete permission for anon.
--
-- Security model:
--   * The browser uses the public "anon" key. That key is safe to publish.
--   * Row Level Security (RLS) is enabled on all tables.
--   * Column-level INSERT grants stop visitors from setting hidden/seed/id.
--   * Direct SELECT on base tables is revoked so visitor_id and report
--     details can never be read by other visitors.
--   * notes_public is a view owned by the table owner (runs with definer
--     rights) and is the ONLY thing the site can read.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1) Tables
-- ----------------------------------------------------------------------------
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  theme      smallint not null check (theme between 1 and 7),
  text       text not null check (char_length(btrim(text)) between 2 and 180),
  lang       text not null check (lang in ('en', 'ko', 'ja', 'es', 'fr', 'de')),
  country    text not null default 'XX' check (country ~ '^[A-Z]{2}$'),
  nickname   text not null default '' check (char_length(nickname) <= 24),
  color      text not null default 'ivory'
             check (color in ('ivory', 'sage', 'peach', 'sky', 'butter', 'lavender')),
  visitor_id text not null check (char_length(visitor_id) between 6 and 64),
  seed       boolean not null default false,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notes_created_at_idx on public.notes (created_at desc);
create index if not exists notes_theme_idx on public.notes (theme);
create index if not exists notes_visitor_idx on public.notes (visitor_id, created_at desc);

create table if not exists public.reactions (
  id         bigint generated always as identity primary key,
  note_id    uuid not null references public.notes (id) on delete cascade,
  visitor_id text not null check (char_length(visitor_id) between 6 and 64),
  created_at timestamptz not null default now(),
  unique (note_id, visitor_id)
);

create index if not exists reactions_note_idx on public.reactions (note_id);

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  note_id    uuid not null references public.notes (id) on delete cascade,
  reason     text not null check (reason in ('spam', 'harassment', 'hate', 'personal_info', 'other')),
  visitor_id text not null check (char_length(visitor_id) between 6 and 64),
  created_at timestamptz not null default now(),
  unique (note_id, visitor_id)
);

create index if not exists reports_note_idx on public.reports (note_id);

-- ----------------------------------------------------------------------------
-- 2) Triggers: cooldown / daily cap, and auto-hide at 3 reports
-- ----------------------------------------------------------------------------
create or replace function public.enforce_post_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent int;
  today_count int;
begin
  -- 30-second cooldown per visitor
  if exists (
    select 1 from public.notes
    where visitor_id = new.visitor_id
      and created_at > now() - interval '30 seconds'
  ) then
    raise exception 'cooldown: please wait 30 seconds between notes'
      using errcode = 'P0001';
  end if;

  -- soft daily cap: 30 notes per visitor per UTC day
  select count(*) into today_count
  from public.notes
  where visitor_id = new.visitor_id
    and created_at >= (now() at time zone 'utc')::date;

  if today_count >= 30 then
    raise exception 'cooldown: daily limit reached (30 notes per day)'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists notes_post_limits on public.notes;
create trigger notes_post_limits
  before insert on public.notes
  for each row execute function public.enforce_post_limits();

create or replace function public.auto_hide_reported_note()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  report_count int;
begin
  select count(*) into report_count
  from public.reports
  where note_id = new.note_id;

  if report_count >= 3 then
    update public.notes set hidden = true where id = new.note_id;
  end if;

  return new;
end;
$$;

drop trigger if exists reports_auto_hide on public.reports;
create trigger reports_auto_hide
  after insert on public.reports
  for each row execute function public.auto_hide_reported_note();

-- ----------------------------------------------------------------------------
-- 3) Public read view (excludes visitor_id, counts hearts, hides flagged)
-- ----------------------------------------------------------------------------
create or replace view public.notes_public as
select
  n.id,
  n.theme,
  n.text,
  n.lang,
  n.country,
  n.nickname,
  n.color,
  n.seed,
  n.created_at,
  coalesce((select count(*) from public.reactions r where r.note_id = n.id), 0)::int as hearts,
  coalesce((select count(*) from public.reports rp where rp.note_id = n.id), 0)::int as report_count
from public.notes n
where n.hidden = false;

-- ----------------------------------------------------------------------------
-- 4) Permissions (least privilege)
-- ----------------------------------------------------------------------------
-- Supabase grants table privileges to anon/authenticated by default —
-- remove everything and hand back only what the wall needs.
revoke all on public.notes     from anon, authenticated;
revoke all on public.reactions from anon, authenticated;
revoke all on public.reports   from anon, authenticated;
revoke all on public.notes_public from anon, authenticated;

grant insert (theme, text, lang, country, nickname, color, visitor_id)
  on public.notes to anon, authenticated;
grant insert (note_id, visitor_id)
  on public.reactions to anon, authenticated;
grant insert (note_id, reason, visitor_id)
  on public.reports to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;
grant select on public.notes_public to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5) Row Level Security
-- ----------------------------------------------------------------------------
alter table public.notes     enable row level security;
alter table public.reactions enable row level security;
alter table public.reports   enable row level security;

drop policy if exists "notes_anon_insert" on public.notes;
create policy "notes_anon_insert"
  on public.notes
  for insert
  to anon, authenticated
  with check (hidden = false and seed = false);

drop policy if exists "reactions_anon_insert" on public.reactions;
create policy "reactions_anon_insert"
  on public.reactions
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "reports_anon_insert" on public.reports;
create policy "reports_anon_insert"
  on public.reports
  for insert
  to anon, authenticated
  with check (true);

-- No SELECT / UPDATE / DELETE policies for anon or authenticated:
--   * visitors read only through the notes_public view
--   * nobody can edit or delete a note with the public key
--   * hiding is done only by the security-definer trigger above

-- ----------------------------------------------------------------------------
-- 6) Optional: verification queries (run after setup to confirm)
-- ----------------------------------------------------------------------------
-- select * from public.notes_public order by created_at desc limit 5;
-- insert into public.notes (theme, text, lang, country, nickname, color, visitor_id)
--   values (6, 'A quiet test note from the SQL editor.', 'en', 'KR', '', 'ivory', 'v-test-visitor-0001');
-- insert into public.reports (note_id, reason, visitor_id)
--   select id, 'spam', 'v-test-visitor-0002' from public.notes where visitor_id = 'v-test-visitor-0001';
-- select id, text, hidden from public.notes where visitor_id = 'v-test-visitor-0001';
-- delete from public.notes where visitor_id = 'v-test-visitor-0001';  -- clean up your test row

-- ----------------------------------------------------------------------------
-- 7) Free-tier & abuse notes (honest limits)
-- ----------------------------------------------------------------------------
-- * Supabase Free Tier (as commonly documented — check current pricing):
--   ~500 MB database, ~5 GB monthly egress, 50,000 monthly active users,
--   2 active projects. Projects pause after about 1 week of inactivity
--   instead of billing your card (no card is required).
-- * A text row is a few hundred bytes; 500 MB holds hundreds of thousands
--   of notes. Reads of notes_public are cached in the browser per session.
-- * The client enforces a 30s cooldown and 180-char limit; the DB enforces
--   the same plus a 30-notes/day/visitor cap. For stronger protection later,
--   add a free Cloudflare Turnstile check or Supabase Edge Function rate
--   limiting — neither requires a paid plan at small scale.
-- * The site always renders its 50 curated starter notes client-side, so the
--   wall is never empty even before the first live note arrives.
-- * To wipe all live notes (SQL Editor):
--     delete from public.notes;
-- * To un-hide a note after review:
--     update public.notes set hidden = false where id = '<uuid>';
--     delete from public.reports where note_id = '<uuid>';
-- ============================================================================
