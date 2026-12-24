-- Khidmat Connect Supabase schema
-- Run this once in Supabase Dashboard -> SQL Editor.
-- No sample data is inserted.

create extension if not exists pgcrypto;
create sequence if not exists public.khidmat_code_seq start with 1001;

create table if not exists public.centers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  area text not null check (char_length(area) between 1 and 60),
  type text not null default 'Help Center',
  hours text not null default 'Not set',
  total_capacity integer not null default 0 check (total_capacity >= 0),
  remaining_capacity integer not null default 0 check (remaining_capacity >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('KH-' || nextval('public.khidmat_code_seq')),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (phone ~ '^03[0-9]{9}$'),
  area text not null,
  category text not null check (category in ('Food / Ration', 'Medicine', 'Health', 'Other')),
  priority text not null check (priority in ('High', 'Medium', 'Low')),
  score integer not null check (score between 0 and 100),
  status text not null default 'Received'
    check (status in ('Received', 'Verified', 'Assigned', 'Delivered')),
  family_size integer not null check (family_size between 1 and 20),
  request_text text not null check (char_length(request_text) between 1 and 1200),
  summary text not null default '',
  suggested_package text not null default '',
  center_name text not null default '',
  flags jsonb not null default '[]'::jsonb,
  submitted_by text not null default 'Self',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 300),
  created_at timestamptz not null default now()
);

create index if not exists requests_phone_category_status_idx
  on public.requests (phone, category, status);
create index if not exists requests_status_score_idx
  on public.requests (status, score desc);
create index if not exists requests_created_at_idx
  on public.requests (created_at desc);

-- One active request per phone + category, enforced by the database
-- itself so simultaneous submissions cannot both slip through.
create unique index if not exists requests_active_phone_category_unique
  on public.requests (phone, category)
  where status <> 'Delivered';

-- Lock direct browser/database access. The Next.js server uses the
-- service-role key, which bypasses RLS. Do not add public policies.
alter table public.centers enable row level security;
alter table public.requests enable row level security;
alter table public.activity enable row level security;

revoke all on public.centers from anon, authenticated;
revoke all on public.requests from anon, authenticated;
revoke all on public.activity from anon, authenticated;
revoke all on sequence public.khidmat_code_seq from anon, authenticated;
