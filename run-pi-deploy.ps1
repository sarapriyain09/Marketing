param(
  [string]$PiHost = "sarapriyain@192.168.0.64",
  [string]$RemoteRoot = "/home/sarapriyain/Projects/Marketing",
  [string]$Pm2App = "marketing",
  [switch]$InstallDeps,
  [switch]$SkipBuild
)

$scriptPath = Join-Path $PSScriptRoot "scripts/deploy-marketing-to-pi.ps1"

& $scriptPath `
  -PiHost $PiHost `
  -RemoteRoot $RemoteRoot `
  -Pm2App $Pm2App `
  -InstallDeps:$InstallDeps `
  -SkipBuild:$SkipBuild
