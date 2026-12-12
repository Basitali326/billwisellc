-- Billwise LLC: client reviews (testimonials) table.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once.

create table if not exists public.billwise_reviews (
  id             uuid        primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  name           text        not null check (char_length(name) between 2 and 100),
  practice_name  text        check (char_length(practice_name) <= 150),
  role           text        check (char_length(role) <= 80),
  rating         smallint    not null check (rating between 1 and 5),
  message        text        not null check (char_length(message) between 20 and 1000),
  approved       boolean     not null default false,
  -- one-way hash of the sender's IP, used only to rate-limit submissions (never shown)
  ip_hash        text
);

create index if not exists billwise_reviews_approved_created_idx on public.billwise_reviews (approved, created_at desc);
create index if not exists billwise_reviews_ip_hash_created_idx on public.billwise_reviews (ip_hash, created_at desc);

-- Row Level Security ON with NO policies: the public anon key can neither read
-- nor write this table. Only the website's server functions (using the secret
-- service-role key) can, and the public endpoint only returns approved reviews.
alter table public.billwise_reviews enable row level security;
revoke all on table public.billwise_reviews from anon, authenticated;

-- The website's server functions use the service_role (secret) key.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.billwise_reviews to service_role;
