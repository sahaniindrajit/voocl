# Removes Voocl for the current user. Windows runs it from Settings, Apps.
param(
    [switch]$Quiet,     # don't ask: settings, history and keys stay
    [switch]$RemoveData # also remove settings, history and keys
)

$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'Programs\Voocl'
$exe = Join-Path $folder 'voocl.exe'

if (-not $Quiet -and -not $RemoveData) {
    $answer = Read-Host 'Also delete your settings, history, dictionary and API keys? [y/N]'
    $RemoveData = $answer -match '^\s*y'
}

$running = Get-Process voocl -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
if ($running) {
    $running | Stop-Process -Force
    $running | Wait-Process -Timeout 15
}

$current = 'HKCU:\Software\Microsoft\Windows\CurrentVersion'
foreach ($key in "$current\Run", "$current\Explorer\StartupApproved\Run") {
    Remove-ItemProperty -Path $key -Name 'Voocl' -ErrorAction SilentlyContinue
}

# The speech model, logs and web cache go in any case. They can be downloaded
# or created again.
$remove = @((Join-Path ([Environment]::GetFolderPath('Programs')) 'Voocl.lnk'), (Join-Path $env:LOCALAPPDATA 'Voocl'))
if ($RemoveData) {
    $remove += Join-Path $env:APPDATA 'Voocl'
    foreach ($account in 'openai', 'anthropic') { cmdkey.exe "/delete:Voocl:$account" | Out-Null }
}
foreach ($path in $remove) {
    if (-not (Test-Path $path)) { continue }
    # Windows takes a moment to let go of the files of a stopped process.
    for ($try = 1; $try -le 10; $try++) {
        try { Remove-Item $path -Recurse -Force; break } catch { if ($try -eq 10) { throw }; Start-Sleep -Milliseconds 500 }
    }
}

# Last, so it can be repeated if something above fails.
Remove-Item "$current\Uninstall\Voocl" -Recurse -Force -ErrorAction SilentlyContinue
Set-Location $env:TEMP
Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'Voocl was removed.'
