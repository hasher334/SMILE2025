#!/usr/bin/env bash
# Applies supabase/migrations/0001_init.sql to a throwaway database twice (to prove it is
# idempotent), then runs supabase/tests/check_migration.sql. Simulates Supabase's default grants
# to anon and authenticated so the lockdown checks mean something.
#
# Needs a local PostgreSQL with the pgvector extension, and a superuser to create roles and
# databases. The libpq environment decides the connection. Run as the postgres user:
#   sudo -u postgres scripts/check-migration.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="verifeye_migration_check"

psql -X -q -v ON_ERROR_STOP=1 -d postgres <<SQL
drop database if exists ${DB};
do \$\$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end \$\$;
create database ${DB};
SQL

cleanup() {
  psql -X -q -d postgres -c "drop database if exists ${DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

psql -X -q -v ON_ERROR_STOP=1 -d "${DB}" <<SQL
create extension if not exists vector;
alter default privileges in schema public grant all on tables to anon, authenticated;
SQL

psql -X -q -v ON_ERROR_STOP=1 -d "${DB}" -f "${ROOT}/supabase/migrations/0001_init.sql"
echo "pass 1 applied"
psql -X -q -v ON_ERROR_STOP=1 -d "${DB}" -f "${ROOT}/supabase/migrations/0001_init.sql"
echo "pass 2 applied (idempotent)"

psql -X -v ON_ERROR_STOP=1 -d "${DB}" -f "${ROOT}/supabase/tests/check_migration.sql"
echo "all migration checks passed"
