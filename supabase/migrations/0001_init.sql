-- VerifEye initial schema (Supabase / PostgreSQL with pgvector).
-- Principles:
--   * Row Level Security is on for every table. Clients get only what a policy grants.
--   * Pending verification results are never stored (the classification check excludes them).
--   * A definitive verdict must reference at least one source URL (database-level invariant).
--   * Instagram tokens are stored encrypted by the application; clients have no access.

create extension if not exists vector;

-- Global claim intelligence store (Level 1 cache and reuse).
create table if not exists public.claims (
  id                  uuid primary key default gen_random_uuid(),
  claim_key           text not null unique,            -- sha256 of the normalised claim
  normalized_text     text not null,
  -- Dimension depends on the embedding model chosen; change before first use.
  embedding           vector(1536),
  classification      text not null check (classification in (
                        'supported_by_evidence', 'missing_important_context', 'misleading',
                        'contradicted_by_evidence', 'insufficient_evidence', 'disputed', 'opinion')),
  explanation         text not null,
  evidence            jsonb not null default '[]'::jsonb,
  source_urls         text[] not null default '{}',
  geographic_context  text,
  relevant_dates      jsonb not null default '{}'::jsonb,
  research_timestamp  timestamptz not null,
  expires_at          timestamptz not null,
  methodology_version text not null,
  correction_history  jsonb not null default '[]'::jsonb,
  created_at          timestamptz not null default now(),
  constraint definitive_needs_sources check (
    classification not in ('supported_by_evidence', 'contradicted_by_evidence')
    or cardinality(source_urls) > 0)
);

create index if not exists claims_embedding_hnsw on public.claims using hnsw (embedding vector_cosine_ops);
create index if not exists claims_expires_at on public.claims (expires_at);

alter table public.claims enable row level security;
-- No policies: only the server (service role) reads or writes claims.

-- Per-user consumer settings. Owners only.
create table if not exists public.user_settings (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  verification_enabled boolean not null default true,
  mode                 text not null default 'passive' check (mode in ('passive', 'enhanced', 'research')),
  categories           text[] not null default array['news', 'health', 'finance', 'science', 'other'],
  updated_at           timestamptz not null default now()
);

alter table public.user_settings enable row level security;
create policy "settings: owner can read" on public.user_settings
  for select using (auth.uid() = user_id);
create policy "settings: owner can insert" on public.user_settings
  for insert with check (auth.uid() = user_id);
create policy "settings: owner can update" on public.user_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "settings: owner can delete" on public.user_settings
  for delete using (auth.uid() = user_id);

-- Connected Instagram accounts. Tokens are encrypted by the application before insert.
-- No client policies: only the server can read or write this table.
create table if not exists public.instagram_connections (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  ig_user_id       text not null,
  encrypted_token  bytea not null,
  scopes           text[] not null,
  token_expires_at timestamptz,
  created_at       timestamptz not null default now(),
  revoked_at       timestamptz
);

alter table public.instagram_connections enable row level security;

-- Audit log. Records actions and identifiers only, never content or tokens.
create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete set null,
  action     text not null,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;
-- No policies: server-side only.

-- Account deletion: deleting the auth user removes settings and connections (cascade)
-- and detaches audit rows (set null). Claim rows are shared across users, so they are not
-- tied to an account. Before storing any claim text, check it for personal data; the
-- application must not persist third-party media or personal information without authorisation.
