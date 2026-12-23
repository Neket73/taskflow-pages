#!/usr/bin/env bash
# Isolated test deployment for Linux x86_64. Uses neither production data nor credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$(pg_config --bindir):$PATH"
bash scripts/tools.sh
umask 077
scratch="$(mktemp -d)"
pids=()
cleanup() {
  if (( ${#pids[@]} )); then kill "${pids[@]}" 2>/dev/null || true; fi
  pg_ctl -D "$scratch/pg" -m fast -w stop >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
export PGHOST=127.0.0.1 PGPORT=55324 PGDATABASE=postgres PGUSER=postgres
export PGPASSWORD="$(openssl rand -hex 18)"
printf '%s\n' "$PGPASSWORD" > "$scratch/pgpass"
initdb --locale=C -E UTF8 -D "$scratch/pg" -U postgres --pwfile="$scratch/pgpass" -A scram-sha-256 > /dev/null
pg_ctl -D "$scratch/pg" -l "$scratch/db.log" -o "-h 127.0.0.1 -k $scratch -p $PGPORT" -w start
psql -X -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth to authenticated;
create extension if not exists pgcrypto;
SQL
export GOTRUE_DB_DRIVER=postgres
export GOTRUE_DB_DATABASE_URL="postgres://postgres:$PGPASSWORD@127.0.0.1:$PGPORT/postgres?sslmode=disable&search_path=auth,public"
export GOTRUE_DB_NAMESPACE=auth GOTRUE_API_HOST=127.0.0.1 GOTRUE_API_PORT=55322
export GOTRUE_SITE_URL=http://127.0.0.1:4173 API_EXTERNAL_URL=http://127.0.0.1:55321/auth/v1
export GOTRUE_JWT_SECRET="$(openssl rand -hex 32)"
export GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
export GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_RATE_LIMIT_EMAIL_SENT=100
export GOTRUE_RATE_LIMIT_SIGN_UPS=100 GOTRUE_RATE_LIMIT_VERIFY=100
export GOTRUE_DB_MIGRATIONS_PATH="$PWD/.tools/migrations"
wait_for() {
  for i in {1..120}; do
    if curl --max-time 1 -fsS "$1" >/dev/null 2>&1; then return; fi
    sleep .25
  done
  tail -20 "$scratch/$2.log"
  exit 1
}
(cd .tools && ./auth migrate) >"$scratch/migrate.log" 2>&1 || { tail -10 "$scratch/migrate.log"; exit 1; }
(cd .tools && exec ./auth serve) >"$scratch/auth.log" 2>&1 &
pids+=("$!")
wait_for http://127.0.0.1:55322/health auth
psql -X -v ON_ERROR_STOP=1 -f supabase/schema.sql
export PGRST_DB_URI="postgres://postgres:$PGPASSWORD@127.0.0.1:$PGPORT/postgres?sslmode=disable"
export PGRST_JWT_SECRET="$GOTRUE_JWT_SECRET" PGRST_DB_ANON_ROLE=anon PGRST_DB_SCHEMAS=public
export PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT=55323
.tools/postgrest >"$scratch/rest.log" 2>&1 &
pids+=("$!")
wait_for http://127.0.0.1:55323/ rest
node scripts/proxy.js >"$scratch/proxy.log" 2>&1 &
pids+=("$!")
wait_for http://127.0.0.1:55321/auth/v1/health proxy
export TASKFLOW_TEST=1 VITE_SUPABASE_URL=http://127.0.0.1:55321 VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local_testing_only
unset PGPASSWORD GOTRUE_DB_DATABASE_URL PGRST_DB_URI GOTRUE_JWT_SECRET PGRST_JWT_SECRET
echo 'PostgreSQL + Supabase Auth + PostgREST ready'
case "${1:-test}" in
  serve) npm run dev -- --port 4173 --strictPort ;;
  test) npm run verify && npm run test:e2e ;;
  *) exit 2 ;;
esac
