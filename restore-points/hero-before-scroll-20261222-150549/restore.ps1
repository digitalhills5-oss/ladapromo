$ErrorActionPreference = 'Stop'
$landingRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Get-ChildItem -LiteralPath $PSScriptRoot -File | Where-Object { $_.Extension -in '.html', '.css', '.js' } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $landingRoot $_.Name) -Force
}
Write-Output 'Previous landing restored.'
