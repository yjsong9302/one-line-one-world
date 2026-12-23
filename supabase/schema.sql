-- ============================================================================
-- ONE LINE, ONE WORLD — Supabase schema v3 (0원 Free Tier, no credit card)
-- ============================================================================
-- Run this whole file once in: Supabase Dashboard → SQL Editor → New query → Run.
-- It is safe to run again on a project that already has the v1/v2 schema:
-- every change is additive and idempotent.
--
-- What it sets up:
--   1. notes       — one row per pinned note. v3 adds:
--                      date_key    date  (UTC day the note belongs to)
--                      note_kind   'question' | 'free'
--                      font_style  'serif' | 'sans' | 'hand' | 'mono'
--                      paper_color 'cream' | 'butter' | 'sky' | 'peach' | 'sage' | 'rose'
--                    (the legacy theme / color columns are kept so older notes
--                     and older clients keep working; the canvas shows real
--                     visitor notes only — seed notes are never rendered.)
--   2. reactions   — one heart per visitor per note (unique)
--   3. reports     — one anonymous report per visitor per note (unique)
--   4. site_visits — one anonymous hashed token per visitor per UTC day.
--                    No cookies, no IPs, no personal data: only a one-way hash
--                    of a random browser token. Used for the real TODAY / TOTAL
--                    visitor counters.
--   5. Triggers    — 30-second cooldown + 30 notes/day per visitor;
--                    a note is auto-hidden (hidden = true) at 3 reports
--   6. View        — notes_public (safe public read model, never exposes visitor_id)
--   7. RPC         — record_visit(p_day text)  (records today's anonymous visit)
--                    get_site_stats(p_day text) → today_visitors, total_visitors, today_notes
--   8. Permissions — anon may only INSERT into the 3 write tables, SELECT the
--                    view, and EXECUTE the two read-only/counter functions.
--                    There is NO update or delete permission for anon.
--
-- Security model:
--   * The browser uses the public "anon" key. That key is safe to publish.
--   * Row Level Security (RLS) is enabled on all tables.
--   * Column-level INSERT grants stop visitors from setting id/hidden/seed/created_at.
--   * Direct SELECT on base tables is revoked, so visitor_id and report details
--     can never be read by other visitors.
--   * notes_public is a view owned by the table owner (security definer
--     rights) and is the ONLY row data the site can read.
--   * site_visits has no anon policies at all; it is only touched by the two
--     security-definer functions below, which expose aggregate counts only.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1) Tables
-- ----------------------------------------------------------------------------
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  theme       smallint default 1 check (theme between 1 and 7),
  text        text not null check (char_length(btrim(text)) between 2 and 180),
  lang        text not null check (lang in ('en', 'ko', 'ja', 'es', 'fr', 'de')),
  country     text not null default 'XX' check (country ~ '^[A-Z]{2}$'),
  nickname    text not null default '' check (char_length(nickname) <= 24),
  color       text not null default 'ivory'
              check (color in ('ivory', 'sage', 'peach', 'sky', 'butter', 'lavender')),
  date_key    date not null default ((now() at time zone 'utc')::date),
  note_kind   text not null default 'question' check (note_kind in ('question', 'free')),
  font_style  text not null default 'serif' check (font_style in ('serif', 'sans', 'hand', 'mono')),
  paper_color text not null default 'cream' check (paper_color in ('cream', 'butter', 'sky', 'peach', 'sage', 'rose')),
  visitor_id  text not null check (char_length(visitor_id) between 6 and 64),
  seed        boolean not null default false,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists notes_created_at_idx on public.notes (created_at desc);
create index if not exists notes_theme_idx on public.notes (theme);
create index if not exists notes_visitor_idx on public.notes (visitor_id, created_at desc);

-- v1 → v3 additive upgrade (no-ops on a fresh project created above) ---------
alter table public.notes add column if not exists date_key date;
update public.notes
   set date_key = (created_at at time zone 'utc')::date
 where date_key is null;
alter table public.notes alter column date_key set default ((now() at time zone 'utc')::date);
alter table public.notes alter column date_key set not null;

alter table public.notes add column if not exists note_kind text not null default 'question';
alter table public.notes add column if not exists font_style text not null default 'serif';
alter table public.notes add column if not exists paper_color text not null default 'cream';

-- map legacy ink tones onto the v3 film-paper tones for old rows
update public.notes set paper_color = 'cream'  where paper_color = 'cream' and color = 'ivory';
update public.notes set paper_color = 'rose'   where color = 'lavender' and paper_color = 'cream';
update public.notes set paper_color = color    where color in ('butter', 'sky', 'peach', 'sage') and paper_color = 'cream';

do $$ begin
  alter table public.notes add constraint notes_note_kind_chk check (note_kind in ('question', 'free'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.notes add constraint notes_font_style_chk check (font_style in ('serif', 'sans', 'hand', 'mono'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.notes add constraint notes_paper_color_chk check (paper_color in ('cream', 'butter', 'sky', 'peach', 'sage', 'rose'));
exception when duplicate_object then null; end $$;

-- new notes are not tied to the old seven themes
alter table public.notes alter column theme drop not null;
alter table public.notes alter column theme set default 1;

create index if not exists notes_date_key_idx on public.notes (date_key desc, created_at desc);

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

-- Anonymous, hashed, per-day visits. One row per browser token per UTC day.
create table if not exists public.site_visits (
  id         bigint generated always as identity primary key,
  day_key    date not null,
  token_hash text not null check (char_length(token_hash) between 16 and 128),
  created_at timestamptz not null default now(),
  unique (day_key, token_hash)
);

create index if not exists site_visits_day_idx on public.site_visits (day_key);
create index if not exists site_visits_token_idx on public.site_visits (token_hash);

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
--    New columns are appended at the end so CREATE OR REPLACE VIEW also works
--    on a v1/v2 database.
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
  coalesce((select count(*) from public.reports rp where rp.note_id = n.id), 0)::int as report_count,
  n.date_key,
  n.note_kind,
  n.font_style,
  n.paper_color
from public.notes n
where n.hidden = false and n.seed = false;

-- ----------------------------------------------------------------------------
-- 4) Real visitor counter (privacy-safe: anonymous hashed token only)
-- ----------------------------------------------------------------------------
-- The browser sends p_day ('YYYY-MM-DD', UTC) and an anonymous one-way hash
-- of its random local token in the header  x-olow-token.  We hash it again
-- with a server-side pepper and keep at most one row per token per day, so
-- refreshing the page never double-counts and no cookie / IP / PII is stored.
create or replace function public.record_visit(p_day text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  d   date;
  tok text;
  h   text;
begin
  if p_day ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      d := p_day::date;
    exception when others then
      d := (now() at time zone 'utc')::date;
    end;
  else
    d := (now() at time zone 'utc')::date;
  end if;

  -- only today's visit is recorded (no back-filling or future days)
  if d <> (now() at time zone 'utc')::date then
    return;
  end if;

  begin
    tok := current_setting('request.headers', true)::jsonb ->> 'x-olow-token';
  exception when others then
    tok := null;
  end;

  if tok is null or char_length(tok) < 16 or char_length(tok) > 128 then
    return;
  end if;

  h := encode(digest(tok || '|' || d::text || '|olow-v1', 'sha256'), 'hex');

  insert into public.site_visits (day_key, token_hash)
  values (d, h)
  on conflict (day_key, token_hash) do nothing;
end;
$$;

create or replace function public.get_site_stats(p_day text)
returns table (today_visitors int, total_visitors int, today_notes int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date;
begin
  if p_day ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      d := p_day::date;
    exception when others then
      d := (now() at time zone 'utc')::date;
    end;
  else
    d := (now() at time zone 'utc')::date;
  end if;

  return query
  select
    (select count(*)::int from public.site_visits v where v.day_key = d),
    (select count(distinct v.token_hash)::int from public.site_visits v),
    (select count(*)::int from public.notes n where n.hidden = false and n.date_key = d);
end;
$$;

-- ----------------------------------------------------------------------------
-- 5) Permissions (least privilege)
-- ----------------------------------------------------------------------------
revoke all on public.notes        from anon, authenticated;
revoke all on public.reactions    from anon, authenticated;
revoke all on public.reports      from anon, authenticated;
revoke all on public.site_visits  from anon, authenticated;
revoke all on public.notes_public from anon, authenticated;

grant insert (theme, text, lang, country, nickname, color, date_key, note_kind, font_style, paper_color, visitor_id)
  on public.notes to anon, authenticated;
grant insert (note_id, visitor_id)
  on public.reactions to anon, authenticated;
grant insert (note_id, reason, visitor_id)
  on public.reports to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;
grant select on public.notes_public to anon, authenticated;

revoke all on function public.record_visit(text)  from public;
revoke all on function public.get_site_stats(text) from public;
grant execute on function public.record_visit(text)  to anon, authenticated;
grant execute on function public.get_site_stats(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6) Row Level Security
-- ----------------------------------------------------------------------------
alter table public.notes        enable row level security;
alter table public.reactions    enable row level security;
alter table public.reports      enable row level security;
alter table public.site_visits  enable row level security;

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

-- No SELECT / UPDATE / DELETE policies for anon or authenticated on notes,
-- reactions, reports or site_visits:
--   * visitors read notes only through the notes_public view
--   * visitor counts are read only through get_site_stats() aggregates
--   * nobody can edit or delete a note with the public key
--   * hiding is done only by the security-definer trigger above

-- ----------------------------------------------------------------------------
-- 7) Optional: verification queries (run after setup to confirm)
-- ----------------------------------------------------------------------------
-- select * from public.notes_public order by created_at desc limit 5;
-- insert into public.notes (text, lang, country, nickname, visitor_id, date_key, note_kind, font_style, paper_color)
--   values ('A quiet test note from the SQL editor.', 'en', 'KR', '', 'v-test-visitor-0001',
--           (now() at time zone 'utc')::date, 'question', 'serif', 'cream');
-- select * from public.get_site_stats((now() at time zone 'utc')::date::text);
-- delete from public.notes where visitor_id = 'v-test-visitor-0001';  -- clean up your test row

-- ----------------------------------------------------------------------------
-- 8) Free-tier & abuse notes (honest limits)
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
-- * The canvas shows REAL visitor notes only. The bundled starter notes in
--   assets/seed.js are never rendered (and the view filters seed = false).
-- * To wipe all live notes (SQL Editor):
--     delete from public.notes;
-- * To reset visitor counters:
--     delete from public.site_visits;
-- * To un-hide a note after review:
--     update public.notes set hidden = false where id = '<uuid>';
--     delete from public.reports where note_id = '<uuid>';
-- ============================================================================
