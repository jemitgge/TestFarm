# ============================================================
# TestFarm Agent - Windows Uninstaller (PowerShell)
# Run as Administrator
# ============================================================

#Requires -RunAsAdministrator

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "    TestFarm Agent Uninstaller (Windows)      " -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""

$confirm = Read-Host "  Are you sure you want to uninstall TestFarm Agent? (y/N)"
if ($confirm -ne "y" -and $confirm -ne "Y") {
    Write-Host "  Cancelled." -ForegroundColor Gray
    exit 0
}

Write-Host ""

# Stop and remove scheduled task
Write-Host "[TestFarm] Stopping agent task..." -ForegroundColor Green
$task = Get-ScheduledTask -TaskName "TestFarmAgent" -ErrorAction SilentlyContinue
if ($task) {
    Stop-ScheduledTask -TaskName "TestFarmAgent" -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName "TestFarmAgent" -Confirm:$false
    Write-Host "[TestFarm] Scheduled task removed" -ForegroundColor Green
} else {
    Write-Host "[TestFarm] No scheduled task found (skipped)" -ForegroundColor Yellow
}

# Remove agent files
$installDir = "C:\TestFarm"
if (Test-Path $installDir) {
    # Ask about ADB
    $adbDir = "$installDir\platform-tools"
    $keepAdb = $false
    if (Test-Path $adbDir) {
        $adbChoice = Read-Host "  Keep ADB (platform-tools)? Other apps might use it. (Y/n)"
        if ($adbChoice -ne "n" -and $adbChoice -ne "N") {
            $keepAdb = $true
        }
    }

    if ($keepAdb) {
        Write-Host "[TestFarm] Removing agent files (keeping ADB)..." -ForegroundColor Green
        Get-ChildItem -Path $installDir | Where-Object { $_.Name -ne "platform-tools" } | Remove-Item -Recurse -Force
    } else {
        Write-Host "[TestFarm] Removing all TestFarm files..." -ForegroundColor Green
        Remove-Item -Path $installDir -Recurse -Force

        # Remove ADB from PATH
        $currentPath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
        $newPath = ($currentPath -split ";" | Where-Object { $_ -ne $adbDir -and $_ -ne "" }) -join ";"
        [System.Environment]::SetEnvironmentVariable("Path", $newPath, "Machine")
        Write-Host "[TestFarm] ADB removed from PATH" -ForegroundColor Green
    }
} else {
    Write-Host "[TestFarm] No install directory found (skipped)" -ForegroundColor Yellow
}

# Remove config
$configDir = "$env:USERPROFILE\.testfarm"
if (Test-Path $configDir) {
    Write-Host "[TestFarm] Removing config..." -ForegroundColor Green
    Remove-Item -Path $configDir -Recurse -Force
}

# Remove environment variable
[System.Environment]::SetEnvironmentVariable("TESTFARM_CONFIG_DIR", $null, "Machine")

Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "    TestFarm Agent uninstalled successfully   " -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Note: Node.js was NOT removed." -ForegroundColor Gray
Write-Host "  To remove Node.js: Settings > Apps > Node.js" -ForegroundColor Gray
Write-Host ""
