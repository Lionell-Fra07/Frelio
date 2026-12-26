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
