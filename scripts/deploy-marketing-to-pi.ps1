param(
  [string]$PiHost = "sarapriyain@192.168.0.64",
  [string]$RemoteRoot = "/home/sarapriyain/Projects/Marketing",
  [string]$Pm2App = "marketing",
  [switch]$InstallDeps,
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $repoRoot

function Write-Step([string]$message) {
  Write-Host "`n==> $message" -ForegroundColor Cyan
}

function Assert-LastExit([string]$step) {
  if ($LASTEXITCODE -ne 0) {
    throw "$step failed with exit code $LASTEXITCODE"
  }
}

function Normalize-Path([string]$path) {
  return ($path -replace '\\', '/')
}

Write-Step "Checking SSH connectivity"
ssh $PiHost "echo connected"
Assert-LastExit "SSH connectivity test"

Write-Step "Collecting changed files from git working tree"
$rawStatus = git status --porcelain
Assert-LastExit "git status"

$changedFiles = @()
$deletedFiles = @()

foreach ($line in $rawStatus) {
  if ([string]::IsNullOrWhiteSpace($line)) { continue }
  if ($line.Length -lt 4) { continue }

  $xy = $line.Substring(0, 2)
  $pathPart = $line.Substring(3).Trim()

  if ($pathPart -like "* -> *") {
    $parts = $pathPart -split " -> "
    $pathPart = $parts[$parts.Length - 1]
  }

  if ($pathPart.StartsWith('"') -and $pathPart.EndsWith('"')) {
    $pathPart = $pathPart.Trim('"')
  }

  $unixPath = Normalize-Path $pathPart

  if ($unixPath.StartsWith(".git/") -or $unixPath.StartsWith("node_modules/") -or $unixPath.StartsWith(".next/")) {
    continue
  }

  if ($xy.Contains("D")) {
    $deletedFiles += $unixPath
  } else {
    if (Test-Path -LiteralPath $pathPart) {
      $changedFiles += $unixPath
    }
  }
}

if ($changedFiles.Count -eq 0 -and $deletedFiles.Count -eq 0) {
  Write-Host "No changed files to deploy." -ForegroundColor Yellow
  exit 0
}

Write-Host "Files to upload: $($changedFiles.Count)" -ForegroundColor Gray
Write-Host "Files to delete: $($deletedFiles.Count)" -ForegroundColor Gray

foreach ($file in $changedFiles) {
  $remoteDir = [System.IO.Path]::GetDirectoryName($file)
  if ([string]::IsNullOrWhiteSpace($remoteDir)) {
    $remoteDir = "."
  }
  $remoteDir = Normalize-Path $remoteDir

  ssh $PiHost "mkdir -p '$RemoteRoot/$remoteDir'"
  Assert-LastExit "mkdir remote path for $file"

  $localPath = Join-Path $repoRoot $file
  $remotePath = "$PiHost`:$RemoteRoot/$file"
  Write-Host "Uploading $file" -ForegroundColor DarkGray
  scp "$localPath" "$remotePath"
  Assert-LastExit "scp $file"
}

foreach ($file in $deletedFiles) {
  Write-Host "Deleting remote $file" -ForegroundColor DarkGray
  ssh $PiHost "rm -f '$RemoteRoot/$file'"
  Assert-LastExit "rm remote $file"
}

$remoteCommands = @(
  "cd '$RemoteRoot'"
)

if ($InstallDeps) {
  $remoteCommands += "npm ci"
}

if (-not $SkipBuild) {
  $remoteCommands += "npm run build"
}

$remoteCommands += "pm2 restart '$Pm2App' --update-env"
$remoteCommands += "pm2 save"
$remoteCommands += "pm2 describe '$Pm2App'"

$remoteCommand = ($remoteCommands -join " && ")

Write-Step "Running remote build/restart"
ssh $PiHost $remoteCommand
Assert-LastExit "remote build/restart"

Write-Step "Deployment complete"
Write-Host "Marketing app updated on Pi and PM2 restarted." -ForegroundColor Green
