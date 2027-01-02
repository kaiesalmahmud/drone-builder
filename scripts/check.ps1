# Runs every check for this repository. Used locally, by the pipeline, and by CI.
# Works in Windows PowerShell 5.1 and in PowerShell 7 on any system.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$failed = @()

Push-Location $root
try {
    $config = Get-Content 'pipeline.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    $checks = @($config.checks | Where-Object { $_ })

    $ids = @{}
    foreach ($file in @(Get-ChildItem 'backlog' -Filter '*.md' | Where-Object { $_.Name -ne 'README.md' })) {
        if ($file.Name -notmatch '^(\d{4})-[a-z0-9-]+\.md$') {
            $failed += "backlog/$($file.Name): name must look like 0001-short-name.md"
            continue
        }
        $id = $Matches[1]
        if ($ids.ContainsKey($id)) { $failed += "backlog/$($file.Name): number $id is used twice" }
        $ids[$id] = $true
        # Only the lines between the first two ---, since the text below may quote the same fields.
        $all = [System.IO.File]::ReadAllText($file.FullName)
        $text = [regex]::Match($all, '(?s)\A---\r?\n.*?\n---(?=\r?\n|\z)').Value
        if ($text -notmatch '(?m)^title: *\S') { $failed += "backlog/$($file.Name): title is missing" }
        if ($text -notmatch '(?m)^status: *(proposed|ready|done) *\r?$') { $failed += "backlog/$($file.Name): status must be proposed, ready or done" }
        if ($text -match '(?m)^owner: *\S' -and $text -notmatch '(?m)^owner: *(claude|antigravity) *\r?$') { $failed += "backlog/$($file.Name): owner must be claude or antigravity" }
        if ($all -notmatch '(?m)^- \[[ x]\] \S') { $failed += "backlog/$($file.Name): needs at least one acceptance criterion" }
    }

    foreach ($check in $checks) {
        Write-Host "== $($check.name): $($check.command)"
        # A child shell, so that a check cannot end or alter this script. The command goes
        # through a file, because quotes do not survive as a Windows command-line argument.
        $shell = (Get-Process -Id $PID).Path
        $file = Join-Path ([System.IO.Path]::GetTempPath()) "check-$([guid]::NewGuid()).ps1"
        $script = "$($check.command)`n`$ok = `$?`nif (`$LASTEXITCODE) { exit `$LASTEXITCODE }`nif (-not `$ok) { exit 1 }`nexit 0"
        [System.IO.File]::WriteAllText($file, $script, (New-Object System.Text.UTF8Encoding $true))
        try { & $shell -NoProfile -ExecutionPolicy Bypass -File $file } finally { Remove-Item $file }
        if ($LASTEXITCODE -ne 0) { $failed += "$($check.name) failed" }
    }
    if ($checks.Count -eq 0) {
        Write-Host 'NOTE: pipeline.json lists no project checks yet, so only the backlog was checked.'
    }
} finally {
    Pop-Location
}

if ($failed.Count -gt 0) {
    $failed | ForEach-Object { Write-Host "FAILED  $_" }
    exit 1
}
Write-Host 'All checks passed.'
exit 0
