# Installs Voocl for the current user, or updates it. No administrator rights
# needed. In PowerShell:
#
#   irm https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.ps1 | iex
#
# Optional, set before running it:
#   $env:VOOCL_VERSION = "0.1.0"   installs that version instead of the latest
#   $env:VOOCL_NO_START = "1"      doesn't start Voocl afterwards
#   $env:VOOCL_DOWNLOAD_URL        another place with the release files (tests)

& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue' # it makes downloads very slow in Windows PowerShell
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $releases = 'https://github.com/sahaniindrajit/voocl/releases'
    $source = if ($env:VOOCL_DOWNLOAD_URL) { $env:VOOCL_DOWNLOAD_URL.TrimEnd('/') }
        elseif ($env:VOOCL_VERSION) { "$releases/download/v$($env:VOOCL_VERSION.TrimStart('v'))" }
        else { "$releases/latest/download" }
    $folder = Join-Path $env:LOCALAPPDATA 'Programs\Voocl'
    $exe = Join-Path $folder 'voocl.exe'
    $files = [ordered]@{ 'voocl-windows-amd64.exe' = $exe; 'uninstall.ps1' = (Join-Path $folder 'uninstall.ps1') }

    function Install-WebView2 {
        # Voocl's window needs it. Windows 11 and up-to-date Windows 10 have it.
        $id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
        foreach ($key in "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$id", "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$id") {
            $version = (Get-ItemProperty -Path $key -Name pv -ErrorAction SilentlyContinue).pv
            if ($version -and $version -ne '0.0.0.0') { return }
        }
        Write-Host 'Installing Microsoft WebView2 ...'
        $setup = Join-Path $temp 'webview2.exe'
        Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $setup -UseBasicParsing
        $signature = Get-AuthenticodeSignature $setup
        if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') {
            throw "The WebView2 installer isn't signed by Microsoft."
        }
        $run = Start-Process $setup -ArgumentList '/silent', '/install' -Wait -PassThru
        if ($run.ExitCode -ne 0) { throw "WebView2 couldn't be installed (code $($run.ExitCode))." }
    }

    function Stop-Voocl {
        $running = Get-Process voocl -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
        if ($running) {
            $running | Stop-Process -Force
            $running | Wait-Process -Timeout 15
        }
    }

    function Get-Sha256($path) {
        # Get-FileHash is missing in a Windows PowerShell started from PowerShell 7.
        $file = [IO.File]::OpenRead($path)
        try { [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($file)).Replace('-', '').ToLower() }
        finally { $file.Dispose() }
    }

    function Copy-File($from, $to) {
        # Windows takes a moment to let go of the file of a stopped program.
        for ($try = 1; $try -le 20; $try++) {
            try { Copy-Item $from $to -Force; return } catch { if ($try -eq 20) { throw }; Start-Sleep -Milliseconds 500 }
        }
    }

    function Add-StartMenuEntry {
        $link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'Voocl.lnk'))
        $link.TargetPath = $exe
        $link.WorkingDirectory = $folder
        $link.Description = 'Voice dictation for every app'
        $link.Save()
    }

    function Add-UninstallEntry {
        $key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Voocl'
        $uninstall = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$($files['uninstall.ps1'])`""
        New-Item -Path $key -Force | Out-Null
        $values = @{
            DisplayName = 'Voocl'; Publisher = 'Voocl contributors'; DisplayIcon = $exe; InstallLocation = $folder
            URLInfoAbout = 'https://github.com/sahaniindrajit/voocl'
            UninstallString = $uninstall; QuietUninstallString = "$uninstall -Quiet"
        }
        foreach ($name in $values.Keys) { Set-ItemProperty -Path $key -Name $name -Value $values[$name] }
        foreach ($name in 'NoModify', 'NoRepair') { Set-ItemProperty -Path $key -Name $name -Value 1 -Type DWord }
        Set-ItemProperty -Path $key -Name EstimatedSize -Value ([int]((Get-Item $exe).Length / 1KB)) -Type DWord
    }

    if (-not [Environment]::Is64BitOperatingSystem) { throw 'Voocl needs a 64-bit version of Windows.' }
    $temp = Join-Path ([IO.Path]::GetTempPath()) "voocl-$([Guid]::NewGuid())"
    New-Item -ItemType Directory -Path $temp | Out-Null
    try {
        Write-Host 'Downloading Voocl ...'
        foreach ($name in @('checksums.txt') + $files.Keys) {
            Invoke-WebRequest "$source/$name" -OutFile (Join-Path $temp $name) -UseBasicParsing
        }
        $checksums = Get-Content (Join-Path $temp 'checksums.txt')
        foreach ($name in $files.Keys) {
            if ($checksums -notcontains "$(Get-Sha256 (Join-Path $temp $name))  $name") {
                throw "$name is damaged: its checksum is wrong. Nothing was installed, try again."
            }
        }
        Install-WebView2
        Stop-Voocl
        New-Item -ItemType Directory -Path $folder -Force | Out-Null
        foreach ($name in $files.Keys) { Copy-File (Join-Path $temp $name) $files[$name] }
        Add-StartMenuEntry
        Add-UninstallEntry
    }
    finally {
        Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (-not $env:VOOCL_NO_START) { Start-Process $exe }
    Write-Host "Voocl is installed. It's in the Start menu, and next to the clock while it runs."
}
