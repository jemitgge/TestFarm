# TestFarm Agent Uninstaller (Windows)
#Requires -RunAsAdministrator

$ErrorActionPreference = "Stop"

Write-Host "============================================"
Write-Host "  TestFarm Agent Uninstaller (Windows)"
Write-Host "============================================"
Write-Host ""

$confirm = Read-Host "Are you sure you want to uninstall TestFarm Agent? (y/N)"
if ($confirm -ne "y" -and $confirm -ne "Y") {
    Write-Host "Cancelled."
    exit 0
}

Write-Host "[TestFarm] Stopping scheduled task..." -ForegroundColor Green
Stop-ScheduledTask -TaskName "TestFarmAgent" -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName "TestFarmAgent" -Confirm:$false -ErrorAction SilentlyContinue

Write-Host "[TestFarm] Removing agent files..." -ForegroundColor Green
Remove-Item -Path "C:\TestFarm\agent" -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "[TestFarm] Removing config..." -ForegroundColor Green
Remove-Item -Path "$env:USERPROFILE\.testfarm" -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "[TestFarm] TestFarm Agent has been uninstalled." -ForegroundColor Green
