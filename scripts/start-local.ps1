param([switch]$CheckOnly, [switch]$Web)

$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $ip = '127.0.0.1'
    if (!$Web) {
        $addresses = @(Get-NetIPAddress -InterfaceAlias 'WiFi' -AddressFamily IPv4 |
            Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notlike '169.254.*' })
        if ($addresses.Count -ne 1) {
            throw 'Connect this laptop to the same Wi-Fi as the phone, then retry.'
        }
        $ip = $addresses[0].IPAddress
    }
    $url = "http://${ip}:54321"
    $key = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($key)) {
        throw 'Start the local Frelio Supabase stack before starting Expo.'
    }
    $null = Invoke-RestMethod -Uri "$url/auth/v1/health" -Headers @{ apikey = $key } -TimeoutSec 8
    Write-Host "Local Supabase Auth is available at $url"
    # The configured handler validates an empty request before accessing any workspace.
    try {
        $null = Invoke-RestMethod -Uri "$url/functions/v1/assistant" -Method Post -TimeoutSec 12 -MaximumRedirection 0 `
            -Headers @{ apikey = $key; Authorization = "Bearer $key" } -ContentType 'application/json' -Body '{}'
        throw 'Unexpected assistant response.'
    } catch {
        if ([int]$_.Exception.Response.StatusCode -ne 400 -or $_.ErrorDetails.Message -notmatch '"error"\s*:\s*"invalid"') {
            throw 'Local mock assistant unavailable. Check the local Edge runtime and mock provider settings.'
        }
    }
    Write-Host 'Local assistant handler available (mock only).'
    if ($CheckOnly) { return }

    # Override stale terminal values for this Expo process only.
    $oldUrl = $env:EXPO_PUBLIC_SUPABASE_URL
    $oldKey = $env:EXPO_PUBLIC_SUPABASE_KEY
    $oldHost = $env:REACT_NATIVE_PACKAGER_HOSTNAME
    $oldTarget = $env:EXPO_PUBLIC_APP_ENV
    $oldDisabled = $env:EXPO_PUBLIC_DISABLE_ASSISTANT
    try {
        $env:EXPO_PUBLIC_APP_ENV = 'development'
        $env:EXPO_PUBLIC_DISABLE_ASSISTANT = 'false'
        $env:EXPO_PUBLIC_SUPABASE_URL = $url
        $env:EXPO_PUBLIC_SUPABASE_KEY = $key
        $env:REACT_NATIVE_PACKAGER_HOSTNAME = $ip
        if ($Web) {
            npx.cmd expo start --web --localhost --port 8082 --clear
        } else {
            npx.cmd expo start --go --lan --port 8082 --clear
        }
    } finally {
        $env:EXPO_PUBLIC_APP_ENV = $oldTarget
        $env:EXPO_PUBLIC_DISABLE_ASSISTANT = $oldDisabled
        $env:EXPO_PUBLIC_SUPABASE_URL = $oldUrl
        $env:EXPO_PUBLIC_SUPABASE_KEY = $oldKey
        $env:REACT_NATIVE_PACKAGER_HOSTNAME = $oldHost
    }
} finally {
    Pop-Location
}
