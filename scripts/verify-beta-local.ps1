# Prerequisites: running local Docker stack, migrations applied, local functions served.
# Does not start, reset or migrate any database. Use a local Supabase CLI v3.
param([string]$SupabaseCli = 'supabase')
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$oldKey = $env:FRELIO_LOCAL_ANON_KEY
$oldAi = $env:FRELIO_TEST_AI
try {
    $endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
    if ($LASTEXITCODE -or $endpoint -notmatch '^(npipe|unix):' -or
        ($env:DOCKER_HOST -and $env:DOCKER_HOST -notmatch '^(npipe|unix):')) {
        throw 'Local Docker context required.'
    }
    $port = docker port supabase_kong_Frelio 8000/tcp
    if ($LASTEXITCODE -or !($port -match ':54321$')) { throw 'Local Supabase gateway required.' }
    $env:FRELIO_LOCAL_ANON_KEY = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
    if ($LASTEXITCODE -or !$env:FRELIO_LOCAL_ANON_KEY) { throw 'Local public client key unavailable.' }
    $env:FRELIO_TEST_AI = '1'
    node --test --test-concurrency=2 'tests/*.test.mjs'
    if ($LASTEXITCODE) { throw 'App tests failed.' }
    # Exercise the beta overlay and the founder's exact approval script without persisting either.
    $overlay = (Get-Content -Raw supabase/beta/access.sql) -replace 'commit;\s*$', ''
    if (!$overlay -or $overlay -match 'commit;') { throw 'Expected a transactional beta overlay.' }
    $approve = (Get-Content -Raw supabase/beta/approve.sql).Replace("btrim('')", "btrim(' Invited@Example.test ')")
    $checks = Get-Content -Raw supabase/beta/access-test.sql
    if ($checks -notmatch 'rollback;\s*$') { throw 'Expected beta checks to roll back.' }
    $premium = Get-Content -Raw supabase/beta/20261228170651_beta_assistant_access.sql
    # Reproduce hosted defaults for the duration of this rolled-back test.
    $premium += "`nrevoke select on all tables in schema public from service_role;`n"
    $premium += Get-Content -Raw supabase/beta/20261228171618_beta_assistant_reads.sql
    $entitlements = Get-Content -Raw supabase/beta/premium-test.sql
    "$overlay`n$approve`n$approve`n$premium`n$entitlements`n$checks" | docker exec -i supabase_db_Frelio psql -X -v ON_ERROR_STOP=1 -U supabase_admin -d postgres
    if ($LASTEXITCODE) { throw 'Beta invitation checks failed.' }
    $suites = Get-ChildItem 'supabase/tests' -Filter '*.sql' | ForEach-Object { $_.FullName }
    & $SupabaseCli test db @suites
    if ($LASTEXITCODE) { throw 'Local SQL tests failed.' }
    node --test supabase/tests/upgrade-concurrency.test.mjs
    if ($LASTEXITCODE) { throw 'Upgrade failed.' }
    & $SupabaseCli db lint --schema public,private --fail-on warning
    if ($LASTEXITCODE) { throw 'Database lint failed.' }
    & $SupabaseCli db advisors --level warn
    if ($LASTEXITCODE) { throw 'Review local advisors.' }
} finally {
    $env:FRELIO_LOCAL_ANON_KEY = $oldKey
    $env:FRELIO_TEST_AI = $oldAi
    Pop-Location
}
