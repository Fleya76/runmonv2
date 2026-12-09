# Shared settings for the RunMon factory scripts (Windows PowerShell 5.1).
# Keep this file ASCII-only: PowerShell 5.1 reads BOM-less scripts with the ANSI code page.

$FactoryRepo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$FactoryWorktree = Join-Path (Split-Path $FactoryRepo -Parent) 'runmon-factory'
$FactoryState = Join-Path $FactoryRepo '.factory'
$FactoryLogs = Join-Path $FactoryState 'logs'
$FactoryPauseFile = Join-Path $FactoryState 'PAUSE'
$FactoryLockFile = Join-Path $FactoryState 'lock'
$FactoryPermissions = Join-Path $PSScriptRoot 'permissions.json'

# Max Claude sessions per day, all roles together.
$FactoryDailyCap = 15
# Longest wait for a usage-limit reset before giving up, in minutes.
$FactoryMaxLimitWaitMinutes = 360
# Wait when the limit message gives no reset time, in minutes.
$FactoryDefaultLimitWaitMinutes = 30

[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)

# GitHub CLI may be missing from PATH in shells opened before its install.
$ghDir = Join-Path $env:ProgramFiles 'GitHub CLI'
if ((Test-Path $ghDir) -and ($env:Path -notlike "*$ghDir*")) { $env:Path = "$ghDir;$env:Path" }

function Test-FactoryPaused {
    return (Test-Path $FactoryPauseFile)
}
