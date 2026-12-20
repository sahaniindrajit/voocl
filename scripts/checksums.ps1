# Completes a folder with the files of a release: adds the uninstall script and
# checksums.txt, in the format of sha256sum.
param([Parameter(Mandatory)][string]$Folder)

$ErrorActionPreference = 'Stop'
Copy-Item "$PSScriptRoot\uninstall.ps1" $Folder
$lines = Get-ChildItem $Folder -File | Where-Object Name -ne 'checksums.txt' | Sort-Object Name |
    ForEach-Object { "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  $($_.Name)" }
[IO.File]::WriteAllText((Join-Path $Folder 'checksums.txt'), ($lines -join "`n") + "`n")
