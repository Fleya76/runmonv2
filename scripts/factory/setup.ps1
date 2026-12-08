# One-time setup of the factory worktree (..\runmon-factory). Safe to run again.
# ASCII-only on purpose (PowerShell 5.1).

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

New-Item -ItemType Directory -Force -Path $FactoryLogs | Out-Null

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Warning 'GitHub CLI missing: winget install GitHub.cli, then gh auth login.'
}

if (-not (Test-Path $FactoryWorktree)) {
    & git -C $FactoryRepo fetch origin
    & git -C $FactoryRepo worktree add --detach $FactoryWorktree origin/main
    if ($LASTEXITCODE -ne 0) { throw 'git worktree add failed.' }
}

# Local env files are gitignored: copy them so tests and builds behave as in the main folder.
foreach ($envFile in @('apps\api\.env', 'apps\mobile\.env', 'apps\web\.env.local')) {
    $source = Join-Path $FactoryRepo $envFile
    if (Test-Path $source) { Copy-Item $source (Join-Path $FactoryWorktree $envFile) -Force }
}

Push-Location $FactoryWorktree
try {
    & pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed.' }
}
finally { Pop-Location }

Write-Host "Worktree ready: $FactoryWorktree"
