# Runs factory Claude sessions in the ..\runmon-factory worktree.
# Handles the PAUSE switch, a single lock, the daily cap and usage-limit waits.
# Usage: run-session.ps1 -Role morning|worker [-MaxSessions 3]
# ASCII-only on purpose (PowerShell 5.1).

param(
    [Parameter(Mandatory = $true)][ValidateSet('morning', 'worker')][string]$Role,
    [int]$MaxSessions = 1
)

$ErrorActionPreference = 'Continue'
. (Join-Path $PSScriptRoot 'common.ps1')

New-Item -ItemType Directory -Force -Path $FactoryLogs | Out-Null
$today = Get-Date -Format 'yyyy-MM-dd'
$logFile = Join-Path $FactoryLogs "$today-$Role.log"
$countFile = Join-Path $FactoryState "sessions-$today.txt"

function Write-Log([string]$Message) {
    $line = '{0} [{1}] {2}' -f (Get-Date -Format 's'), $Role, $Message
    Add-Content -Path $logFile -Value $line -Encoding UTF8
    Write-Host $line
}

function Get-SessionCount {
    if (Test-Path $countFile) { return @(Get-Content $countFile).Count }
    return 0
}

# Waits until $Until, minute by minute, unless PAUSE appears. Returns $false if paused.
function Wait-Until([datetime]$Until) {
    while ((Get-Date) -lt $Until) {
        if (Test-FactoryPaused) { return $false }
        Start-Sleep -Seconds 60
    }
    return $true
}

# Returns the reset time announced by a usage-limit message.
function Get-LimitReset([string]$Text) {
    $now = Get-Date
    $m = [regex]::Match($Text, '\|(\d{10})\b')
    if ($m.Success) {
        $epoch = [DateTimeOffset]::FromUnixTimeSeconds([long]$m.Groups[1].Value)
        return $epoch.LocalDateTime.AddMinutes(1)
    }
    $m = [regex]::Match($Text, '(?i)resets?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?')
    if ($m.Success) {
        $hour = [int]$m.Groups[1].Value
        $minute = 0
        if ($m.Groups[2].Success) { $minute = [int]$m.Groups[2].Value }
        $ampm = $m.Groups[3].Value.ToLower()
        if ($ampm -eq 'pm' -and $hour -lt 12) { $hour += 12 }
        if ($ampm -eq 'am' -and $hour -eq 12) { $hour = 0 }
        if ($hour -le 23) {
            $reset = $now.Date.AddHours($hour).AddMinutes($minute + 1)
            if ($reset -le $now) { $reset = $reset.AddDays(1) }
            return $reset
        }
    }
    return $now.AddMinutes($FactoryDefaultLimitWaitMinutes)
}

# Puts the worktree on a clean, up-to-date origin/main and refreshes dependencies when needed.
function Reset-Worktree {
    Push-Location $FactoryWorktree
    try {
        & git fetch origin --prune 2>&1 | Out-Null
        $dirty = (& git status --porcelain) | Out-String
        if ($dirty.Trim()) {
            Write-Log 'Worktree had leftover changes: stashed (git stash list in runmon-factory).'
            & git stash push -u -m "factory-leftover $(Get-Date -Format s)" 2>&1 | Out-Null
        }
        & git switch --detach origin/main 2>&1 | Out-Null
        $hashFile = Join-Path $FactoryState 'lock-hash.txt'
        $hash = (Get-FileHash (Join-Path $FactoryWorktree 'pnpm-lock.yaml')).Hash
        $previous = ''
        if (Test-Path $hashFile) { $previous = (Get-Content $hashFile -Raw).Trim() }
        if ($hash -ne $previous) {
            Write-Log 'pnpm-lock.yaml changed: pnpm install.'
            & pnpm install --frozen-lockfile 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) { Set-Content -Path $hashFile -Value $hash }
            else { Write-Log "pnpm install failed (exit $LASTEXITCODE)." }
        }
    }
    finally { Pop-Location }
}

# Runs one Claude session, waiting through usage limits. Returns done|idle|blocked|paused|error.
function Invoke-ClaudeSession {
    $prompt = "Execute les instructions de docs/factory/prompts/$Role.md"
    $resumePrompt = 'La limite de tokens a coupe ta session. Reprends la meme tache la ou tu t es arrete, sur la meme branche, puis termine par la ligne FACTORY_STATUS.'
    $commonArgs = @('-p', '--output-format', 'json', '--settings', $FactoryPermissions)
    # Set after a usage limit: the next attempt resumes that conversation instead of starting over.
    $resumeId = $null
    for ($attempt = 1; $attempt -le 6; $attempt++) {
        if (Test-FactoryPaused) { return 'paused' }
        if ($resumeId) {
            $claudeArgs = @($resumePrompt, '--resume', $resumeId) + $commonArgs
            Write-Log "Claude session resume $resumeId (attempt $attempt)."
        }
        else {
            $claudeArgs = @($prompt) + $commonArgs
            Write-Log "Claude session start (attempt $attempt)."
        }
        Push-Location $FactoryWorktree
        $output = (& claude @claudeArgs 2>&1 | ForEach-Object { "$_" }) -join "`n"
        $exitCode = $LASTEXITCODE
        Pop-Location

        $result = $output
        $isError = $exitCode -ne 0
        $sessionId = $null
        $jsonStart = $output.IndexOf('{"')
        if ($jsonStart -ge 0) {
            try {
                $json = $output.Substring($jsonStart) | ConvertFrom-Json
                $result = [string]$json.result
                $sessionId = [string]$json.session_id
                $isError = [bool]$json.is_error -or $isError
                Write-Log ("Session end: exit {0}, cost {1} USD, {2} turns." -f $exitCode, $json.total_cost_usd, $json.num_turns)
            }
            catch { Write-Log 'Could not parse the JSON output.' }
        }
        $transcript = Join-Path $FactoryLogs ("{0}-{1}-{2}.txt" -f (Get-Date -Format 'yyyy-MM-dd-HHmmss'), $Role, $attempt)
        Set-Content -Path $transcript -Value $output -Encoding UTF8

        if ($isError -and $output -match '(?i)usage limit|hit your( usage)? limit|limit reached|rate.?limit|out of (extra )?usage') {
            $reset = Get-LimitReset $output
            $waitMinutes = [int](($reset - (Get-Date)).TotalMinutes)
            if ($waitMinutes -gt $FactoryMaxLimitWaitMinutes) {
                Write-Log "Usage limit, reset in $waitMinutes min: too long, next scheduled run will retry."
                return 'error'
            }
            # Resume only a session that had started working; otherwise start over.
            if ($sessionId -and [int]$json.num_turns -gt 1) { $resumeId = $sessionId }
            Write-Log ("Usage limit: waiting until {0:HH:mm}." -f $reset)
            if (-not (Wait-Until $reset)) { return 'paused' }
            continue
        }
        if ($isError -and $resumeId) {
            # The conversation could not be resumed: start a fresh session on the next attempt.
            Write-Log "Resume of $resumeId failed (exit $exitCode): starting a fresh session."
            $resumeId = $null
            continue
        }
        if ($isError) {
            Write-Log "Session failed (exit $exitCode), see $transcript"
            return 'error'
        }
        Add-Content -Path $countFile -Value (Get-Date -Format 's')
        $m = [regex]::Match($result, 'FACTORY_STATUS:\s*(done|idle|blocked)')
        if ($m.Success) { return $m.Groups[1].Value }
        return 'done'
    }
    Write-Log 'Too many usage-limit retries.'
    return 'error'
}

if (Test-FactoryPaused) { Write-Log 'PAUSE file present: nothing to do.'; exit 0 }
if (-not (Test-Path $FactoryWorktree)) { Write-Log "Missing worktree $FactoryWorktree : run setup.ps1."; exit 1 }

# One factory session at a time: wait up to 3 h for the lock.
$lockDeadline = (Get-Date).AddHours(3)
while (Test-Path $FactoryLockFile) {
    $holder = (Get-Content $FactoryLockFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if (-not $holder -or -not (Get-Process -Id ([int]$holder) -ErrorAction SilentlyContinue)) { break }
    if ((Get-Date) -gt $lockDeadline) { Write-Log "Lock held by pid $holder for 3 h: giving up."; exit 0 }
    Start-Sleep -Seconds 300
}
Set-Content -Path $FactoryLockFile -Value $PID

try {
    for ($i = 1; $i -le $MaxSessions; $i++) {
        if (Test-FactoryPaused) { Write-Log 'PAUSE file present: stopping.'; break }
        $count = Get-SessionCount
        if ($count -ge $FactoryDailyCap) { Write-Log "Daily cap reached ($count sessions)."; break }
        Reset-Worktree
        $status = Invoke-ClaudeSession
        Write-Log "Session $i status: $status"
        if ($status -ne 'done') { break }
    }
}
finally {
    Remove-Item -Path $FactoryLockFile -Force -ErrorAction SilentlyContinue
}
