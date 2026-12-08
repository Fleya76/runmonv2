# Creates (or removes with -Unregister) the two Windows scheduled tasks of the factory.
# Tasks run as the current user, only while the session is open (no stored password).
# ASCII-only on purpose (PowerShell 5.1).

param([switch]$Unregister)

$ErrorActionPreference = 'Stop'
$taskPath = '\RunMon\'

if ($Unregister) {
    foreach ($name in @('RunMon Morning', 'RunMon Worker')) {
        Unregister-ScheduledTask -TaskName $name -TaskPath $taskPath -Confirm:$false -ErrorAction SilentlyContinue
    }
    Write-Host 'Factory tasks removed.'
    return
}

$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$script = Join-Path $PSScriptRoot 'run-session.ps1'
$principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 12)

function New-FactoryAction([string]$Arguments) {
    return New-ScheduledTaskAction -Execute $powershell `
        -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" $Arguments"
}

$weekdays = @('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')
$morningTrigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $weekdays -At '07:00'
Register-ScheduledTask -TaskName 'RunMon Morning' -TaskPath $taskPath -Force `
    -Action (New-FactoryAction '-Role morning') -Trigger $morningTrigger `
    -Principal $principal -Settings $settings `
    -Description 'RunMon factory: written morning meeting (GitHub Daily issue).' | Out-Null

# Every 2 hours from 08:00 to 22:00, every day.
$workerTrigger = New-ScheduledTaskTrigger -Daily -At '08:00'
$repeat = New-ScheduledTaskTrigger -Once -At '08:00' -RepetitionInterval (New-TimeSpan -Hours 2) -RepetitionDuration (New-TimeSpan -Hours 14)
$workerTrigger.Repetition = $repeat.Repetition
Register-ScheduledTask -TaskName 'RunMon Worker' -TaskPath $taskPath -Force `
    -Action (New-FactoryAction '-Role worker -MaxSessions 3') -Trigger $workerTrigger `
    -Principal $principal -Settings $settings `
    -Description 'RunMon factory: worker, one backlog task per session, up to 3 per run.' | Out-Null

Get-ScheduledTask -TaskPath $taskPath | Select-Object TaskName, State
