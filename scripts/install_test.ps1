# Installs, updates and removes Voocl for real, from a folder with release
# files that a small local server offers. CI runs it. It removes an installed
# Voocl and its data, so don't run it on a computer where you use Voocl.
param([Parameter(Mandatory)][string]$Exe)

$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'Programs\Voocl'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Voocl.lnk'
$entry = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Voocl'
$data = Join-Path $env:APPDATA 'Voocl'

function Assert($what, $ok) {
    if (-not $ok) { throw "FAILED: $what" }
    Write-Host "ok: $what"
}
function Install { Get-Content "$PSScriptRoot\install.ps1" -Raw | Invoke-Expression }

$release = Join-Path ([IO.Path]::GetTempPath()) "voocl-release-$([Guid]::NewGuid())"
$builds = New-Item -ItemType Directory -Path "$release-builds"
Copy-Item $Exe (Join-Path $builds 'voocl.exe')
foreach ($type in 'AppImage', 'deb', 'rpm') { Set-Content (Join-Path $builds "voocl-linux-amd64.$type") 'for Linux' }
Set-Content (Join-Path $builds 'voocl-macos.zip') 'for macOS'
& "$PSScriptRoot\release.ps1" -Builds $builds -Version '0.0.0' -Folder $release
$scoop = Get-Content "$release\voocl.json" -Raw | ConvertFrom-Json
Assert 'the Scoop manifest has the right checksum' ($scoop.architecture.'64bit'.hash -eq (Get-FileHash $Exe).Hash)

$port = 8931
$server = Start-Job -ArgumentList $release, $port {
    param($release, $port)
    $http = New-Object Net.HttpListener
    $http.Prefixes.Add("http://127.0.0.1:$port/")
    $http.Start()
    while ($true) {
        $call = $http.GetContext()
        $file = Join-Path $release (Split-Path $call.Request.Url.LocalPath -Leaf)
        if (Test-Path $file) { $bytes = [IO.File]::ReadAllBytes($file); $call.Response.OutputStream.Write($bytes, 0, $bytes.Length) }
        else { $call.Response.StatusCode = 404 }
        $call.Response.Close()
    }
}
try {
    $env:VOOCL_DOWNLOAD_URL = "http://127.0.0.1:$port"
    $env:VOOCL_NO_START = '1'
    for ($try = 1; $try -le 50; $try++) {
        try { Invoke-WebRequest "$env:VOOCL_DOWNLOAD_URL/checksums.txt" -UseBasicParsing | Out-Null; break } catch { Start-Sleep -Milliseconds 200 }
    }

    Install
    Assert 'the app is installed' (Test-Path "$folder\voocl.exe")
    Assert 'it is in the Start menu' ((New-Object -ComObject WScript.Shell).CreateShortcut($link).TargetPath -eq "$folder\voocl.exe")
    Assert 'Windows knows how to remove it' ((Get-ItemProperty $entry).UninstallString -like "*$folder\uninstall.ps1*")

    $app = Start-Process "$folder\voocl.exe" -PassThru
    for ($try = 1; $try -le 300 -and -not $app.HasExited -and $app.MainWindowHandle -eq 0; $try++) { Start-Sleep -Milliseconds 200; $app.Refresh() }
    Assert 'the app starts and opens its window' (-not $app.HasExited -and $app.MainWindowHandle -ne 0)
    Install
    Assert 'an update stops the running app' $app.WaitForExit(5000)

    Add-Content (Join-Path $release 'voocl-windows-amd64.exe') 'damaged'
    $before = (Get-FileHash "$folder\voocl.exe").Hash
    $message = try { Install; '' } catch { "$_" }
    Assert 'a damaged download is refused' ($message -match 'checksum is wrong')
    Assert 'and changes nothing' ((Get-FileHash "$folder\voocl.exe").Hash -eq $before)

    New-Item -ItemType Directory $data -Force | Out-Null
    Set-Content "$data\settings.json" '{}'
    cmdkey.exe /generic:Voocl:openai /user:openai /pass:not-a-real-key | Out-Null
    Assert 'a key is stored' ("$(cmdkey.exe /list:Voocl:openai)" -match 'openai')
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$folder\uninstall.ps1" -Quiet
    Assert 'uninstalling works' ($LASTEXITCODE -eq 0)
    Assert 'it removes the app' (-not (Test-Path $folder) -and -not (Test-Path $link) -and -not (Test-Path $entry))
    Assert 'it keeps the settings' (Test-Path "$data\settings.json")
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$PSScriptRoot\uninstall.ps1" -RemoveData
    Assert 'unless asked to remove them' (-not (Test-Path $data))
    Assert 'together with the keys' ("$(cmdkey.exe /list:Voocl:openai)" -notmatch 'User: openai')
}
finally {
    $server | Stop-Job
    $server | Remove-Job -Force
    Remove-Item $release -Recurse -Force -ErrorAction SilentlyContinue
}
