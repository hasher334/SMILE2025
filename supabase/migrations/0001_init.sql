-- VerifEye schema (Supabase / PostgreSQL with pgvector).
-- Principles:
--   * Identity is the Instagram professional account id (ig_user_id), set by the server after
--     Business Login. Supabase Auth is not used, so nothing here depends on auth.users.
--   * Row Level Security is on for every table and no policies are defined. Only the server,
--     using the service role key, reads or writes. anon and authenticated get no privileges.
--   * Pending verification results are never stored (the classification check excludes them).
--   * A definitive verdict must reference at least one source URL (database-level invariant).
--   * Instagram access tokens are encrypted by the application (AES-256-GCM) before insert.
--   * Session cookies are random tokens. Only their SHA-256 hash is stored.

create extension if not exists vector;

-- Global claim intelligence store (Level 1 cache and reuse). Stores titles and links, never
-- source excerpts.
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
  limitations         text[] not null default '{}',
  pipeline_level      smallint not null check (pipeline_level between 1 and 4),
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

-- Connected professional Instagram accounts. This table is the identity for the whole app.
-- Personal accounts are rejected by the application and cannot be inserted (account_type check).
create table if not exists public.instagram_connections (
  ig_user_id       text primary key check (char_length(ig_user_id) between 1 and 40),
  username         text not null,
  account_type     text not null check (account_type in ('BUSINESS', 'MEDIA_CREATOR')),
  encrypted_token  bytea not null,
  scopes           text[] not null default '{}',
  token_issued_at  timestamptz not null,
  token_expires_at timestamptz not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  revoked_at       timestamptz
);

-- Sign-in sessions. Deleting a connection deletes its sessions.
create table if not exists public.sessions (
  token_hash  text primary key check (char_length(token_hash) = 64),   -- SHA-256 hex of the cookie value
  ig_user_id  text not null references public.instagram_connections (ig_user_id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

create index if not exists sessions_ig_user_id on public.sessions (ig_user_id);
create index if not exists sessions_expires_at on public.sessions (expires_at);

-- Per-account consumer settings. Deleting a connection deletes these.
create table if not exists public.user_settings (
  ig_user_id           text primary key references public.instagram_connections (ig_user_id) on delete cascade,
  verification_enabled boolean not null default true,
  mode                 text not null default 'passive' check (mode in ('passive', 'enhanced', 'research')),
  categories           text[] not null default array['news', 'health', 'finance', 'science', 'other'],
  updated_at           timestamptz not null default now()
);

-- Audit log. Records actions and identifiers only, never content or tokens.
-- Rows keep their action after the account is deleted; the link to the account is removed.
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  ig_user_id  text references public.instagram_connections (ig_user_id) on delete set null,
  action      text not null check (char_length(action) between 1 and 64),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

alter table public.claims               enable row level security;
alter table public.instagram_connections enable row level security;
alter table public.sessions             enable row level security;
alter table public.user_settings        enable row level security;
alter table public.audit_log            enable row level security;
-- No policies on purpose: only the service role (server) has access.

revoke all on public.claims, public.instagram_connections, public.sessions,
              public.user_settings, public.audit_log
  from anon, authenticated;

-- Claim rows are shared across users and are not tied to an account. Before storing any claim
-- text, check it for personal data. The application must not persist third-party media or
-- personal information without authorisation.
