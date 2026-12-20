# Puts the files of a release into a folder: the builds for Windows, Linux and
# macOS, the uninstall script, a manifest for Scoop and checksums.txt in the
# format of sha256sum.
param(
    # The folder with voocl.exe, the packages for Linux and the app for macOS.
    [Parameter(Mandatory)][string]$Builds,
    [Parameter(Mandatory)][string]$Version,
    [Parameter(Mandatory)][string]$Folder
)

$ErrorActionPreference = 'Stop'
$repository = 'https://github.com/sahaniindrajit/voocl'
$app = 'voocl-windows-amd64.exe'

New-Item -ItemType Directory -Path $Folder -Force | Out-Null
Copy-Item (Join-Path $Builds 'voocl.exe') (Join-Path $Folder $app)
foreach ($type in 'AppImage', 'deb', 'rpm') { Copy-Item (Join-Path $Builds "voocl-linux-amd64.$type") $Folder }
Copy-Item (Join-Path $Builds 'voocl-macos.zip') $Folder
Copy-Item (Join-Path $PSScriptRoot 'uninstall.ps1') $Folder

function Get-Hash($file) { (Get-FileHash $file -Algorithm SHA256).Hash.ToLower() }
function Save($name, $text) { [IO.File]::WriteAllText((Join-Path (Resolve-Path $Folder) $name), "$text`n") }

$manifest = [ordered]@{
    version = $Version
    description = 'Voice dictation for every app, with your own API key or a local model'
    homepage = $repository
    license = 'GPL-3.0-only'
    architecture = [ordered]@{
        '64bit' = [ordered]@{
            url = "$repository/releases/download/v$Version/$app#/voocl.exe"
            hash = Get-Hash (Join-Path $Folder $app)
        }
    }
    shortcuts = , @('voocl.exe', 'Voocl')
    checkver = 'github'
    autoupdate = [ordered]@{
        architecture = [ordered]@{
            '64bit' = [ordered]@{ url = "$repository/releases/download/v`$version/$app#/voocl.exe" }
        }
        hash = [ordered]@{ url = '$baseurl/checksums.txt' }
    }
}
Save 'voocl.json' ($manifest | ConvertTo-Json -Depth 5)

$lines = Get-ChildItem $Folder -File | Where-Object Name -ne 'checksums.txt' | Sort-Object Name |
    ForEach-Object { "$(Get-Hash $_.FullName)  $($_.Name)" }
Save 'checksums.txt' ($lines -join "`n")
