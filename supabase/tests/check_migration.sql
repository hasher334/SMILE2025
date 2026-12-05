-- Assertions for supabase/migrations/0001_init.sql. Run by scripts/check-migration.sh against a
-- throwaway database. Every failed check raises an exception and stops the script.

create or replace function pg_temp.expect_error(stmt text, expected_state text, label text)
returns void language plpgsql as $$
declare
  failed boolean := false;
  code text;
begin
  begin
    execute stmt;
  exception when others then
    failed := true;
    code := sqlstate;
  end;
  if not failed then
    raise exception 'FAIL %: statement was accepted', label;
  end if;
  if code <> expected_state then
    raise exception 'FAIL %: expected SQLSTATE % but got %', label, expected_state, code;
  end if;
  raise notice 'ok: %', label;
end $$;

-- Claim store invariants ------------------------------------------------------

select pg_temp.expect_error(
  $$insert into public.claims (claim_key, normalized_text, classification, explanation, pipeline_level,
     research_timestamp, expires_at, methodology_version)
    values ('k-nosrc', 't', 'supported_by_evidence', 'e', 3, now(), now() + interval '1 day', 'v1')$$,
  '23514', 'definitive verdict without a source URL is rejected');

select pg_temp.expect_error(
  $$insert into public.claims (claim_key, normalized_text, classification, explanation, pipeline_level,
     research_timestamp, expires_at, methodology_version)
    values ('k-pending', 't', 'verification_in_progress', 'e', 3, now(), now() + interval '1 day', 'v1')$$,
  '23514', 'pending classification is never stored');

select pg_temp.expect_error(
  $$insert into public.claims (claim_key, normalized_text, classification, explanation, pipeline_level,
     research_timestamp, expires_at, methodology_version)
    values ('k-level', 't', 'insufficient_evidence', 'e', 0, now(), now() + interval '1 day', 'v1')$$,
  '23514', 'pipeline level outside 1 to 4 is rejected');

insert into public.claims (claim_key, normalized_text, classification, explanation, source_urls, pipeline_level,
  research_timestamp, expires_at, methodology_version)
values ('k-ok', 't', 'supported_by_evidence', 'e', array['https://example.org/a'], 3,
  now(), now() + interval '1 day', 'v1');

select pg_temp.expect_error(
  $$insert into public.claims (claim_key, normalized_text, classification, explanation, source_urls, pipeline_level,
     research_timestamp, expires_at, methodology_version)
    values ('k-ok', 't', 'supported_by_evidence', 'e', array['https://example.org/a'], 3,
     now(), now() + interval '1 day', 'v1')$$,
  '23505', 'claim_key is unique');

-- Connection and session invariants -------------------------------------------

select pg_temp.expect_error(
  $$insert into public.instagram_connections (ig_user_id, username, account_type, encrypted_token,
     token_issued_at, token_expires_at)
    values ('2001', 'someone', 'PERSONAL', '\x0102', now(), now() + interval '60 days')$$,
  '23514', 'personal accounts cannot be stored');

insert into public.instagram_connections (ig_user_id, username, account_type, encrypted_token,
  token_issued_at, token_expires_at, scopes)
values ('1001', 'lakeside.studio', 'BUSINESS', '\x0102', now(), now() + interval '60 days',
  array['instagram_business_basic']);

select pg_temp.expect_error(
  $$insert into public.sessions (token_hash, ig_user_id, expires_at)
    values ('short', '1001', now() + interval '30 days')$$,
  '23514', 'session token hash must be a 64-character SHA-256 hex digest');

select pg_temp.expect_error(
  $$insert into public.sessions (token_hash, ig_user_id, expires_at)
    values (repeat('b', 64), 'no-such-account', now() + interval '30 days')$$,
  '23503', 'a session must belong to an existing connection');

-- Deleting a connection removes its sessions and settings and unlinks its audit rows.
insert into public.sessions (token_hash, ig_user_id, expires_at)
values (repeat('a', 64), '1001', now() + interval '30 days');
insert into public.user_settings (ig_user_id) values ('1001');
insert into public.audit_log (ig_user_id, action) values ('1001', 'connect');

delete from public.instagram_connections where ig_user_id = '1001';

do $$
begin
  if (select count(*) from public.sessions where ig_user_id = '1001') <> 0 then
    raise exception 'FAIL sessions were not removed with the connection';
  end if;
  if (select count(*) from public.user_settings where ig_user_id = '1001') <> 0 then
    raise exception 'FAIL settings were not removed with the connection';
  end if;
  if (select count(*) from public.audit_log where action = 'connect' and ig_user_id is null) <> 1 then
    raise exception 'FAIL audit row was not unlinked from the deleted account';
  end if;
  raise notice 'ok: deleting a connection removes sessions and settings and unlinks audit rows';
end $$;

-- Lockdown: RLS on, no policies, no grants to anon or authenticated -----------

do $$
declare
  t text;
begin
  foreach t in array array['claims', 'instagram_connections', 'sessions', 'user_settings', 'audit_log'] loop
    if not (select relrowsecurity from pg_class
            where relname = t and relnamespace = 'public'::regnamespace) then
      raise exception 'FAIL row level security is off for %', t;
    end if;
    if (select count(*) from pg_policies where schemaname = 'public' and tablename = t) <> 0 then
      raise exception 'FAIL unexpected policy on %', t;
    end if;
    if has_table_privilege('anon', 'public.' || t, 'select')
       or has_table_privilege('authenticated', 'public.' || t, 'select')
       or has_table_privilege('anon', 'public.' || t, 'insert')
       or has_table_privilege('authenticated', 'public.' || t, 'insert') then
      raise exception 'FAIL anon or authenticated can access %', t;
    end if;
  end loop;
  raise notice 'ok: RLS on, no policies, no anon or authenticated access on all five tables';
end $$;
