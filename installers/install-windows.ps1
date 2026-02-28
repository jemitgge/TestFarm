# ============================================================
# TestFarm Agent - Windows One-Click Installer (PowerShell)
# Run as Administrator
# ============================================================

#Requires -RunAsAdministrator

$ErrorActionPreference = "Stop"

$INSTALL_DIR = "C:\TestFarm\agent"
$CONFIG_DIR = "$env:USERPROFILE\.testfarm"

function Log($msg) { Write-Host "[TestFarm] $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[TestFarm] $msg" -ForegroundColor Yellow }
function Error($msg) { Write-Host "[TestFarm] $msg" -ForegroundColor Red; exit 1 }

# === Step 1: Read NAS config ===
$NAS_CONFIG_URL = $env:TESTFARM_NAS_CONFIG_URL

if (-not $NAS_CONFIG_URL) {
    Write-Host "============================================"
    Write-Host "  TestFarm Agent Installer (Windows)"
    Write-Host "============================================"
    Write-Host ""
    $NAS_CONFIG_URL = Read-Host "NAS config URL (e.g., http://nas.company.com/testfarm/testfarm-config.json)"
}

Log "Downloading config from NAS..."
try {
    $configJson = Invoke-RestMethod -Uri $NAS_CONFIG_URL -Method Get
} catch {
    Error "Failed to download config from NAS: $_"
}

$SERVER_URL = $configJson.serverUrl
$REG_TOKEN = $configJson.registrationToken
$NAS_BASE_URL = $configJson.nasBaseUrl
$ADB_SOURCE = if ($configJson.adbSource) { $configJson.adbSource } else { "nas" }

Log "Server URL: $SERVER_URL"

# === Step 2: Install Node.js ===
$nodeCheck = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCheck) {
    Log "Node.js found: $(node --version)"
} else {
    Log "Installing Node.js..."
    $nodeUrl = "$NAS_BASE_URL/tools/node/node-windows.msi"
    $nodeMsi = "$env:TEMP\node-installer.msi"

    try {
        Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeMsi -ErrorAction Stop
    } catch {
        Warn "NAS download failed, using official installer..."
        $nodeUrl = "https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi"
        Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeMsi
    }

    Start-Process msiexec.exe -ArgumentList "/i `"$nodeMsi`" /quiet /norestart" -Wait
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    Remove-Item $nodeMsi -ErrorAction SilentlyContinue
    Log "Node.js installed: $(node --version)"
}

# === Step 3: Install ADB ===
$adbCheck = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCheck) {
    Log "ADB found"
} else {
    Log "Installing ADB..."
    $adbDir = "C:\TestFarm\platform-tools"

    $adbZip = "$env:TEMP\platform-tools.zip"

    if ($ADB_SOURCE -eq "nas") {
        try {
            Invoke-WebRequest -Uri "$NAS_BASE_URL/tools/adb/platform-tools-windows.zip" -OutFile $adbZip -ErrorAction Stop
            Expand-Archive -Path $adbZip -DestinationPath "C:\TestFarm" -Force
            Remove-Item $adbZip -ErrorAction SilentlyContinue
            Log "ADB installed from NAS"
        } catch {
            Warn "NAS download failed, downloading from Google..."
            Invoke-WebRequest -Uri "https://dl.google.com/android/repository/platform-tools-latest-windows.zip" -OutFile $adbZip
            Expand-Archive -Path $adbZip -DestinationPath "C:\TestFarm" -Force
            Remove-Item $adbZip -ErrorAction SilentlyContinue
        }
    } else {
        Log "Downloading ADB from Google..."
        Invoke-WebRequest -Uri "https://dl.google.com/android/repository/platform-tools-latest-windows.zip" -OutFile $adbZip
        Expand-Archive -Path $adbZip -DestinationPath "C:\TestFarm" -Force
        Remove-Item $adbZip -ErrorAction SilentlyContinue
    }

    # Add to PATH
    $currentPath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    if ($currentPath -notlike "*$adbDir*") {
        [System.Environment]::SetEnvironmentVariable("Path", "$currentPath;$adbDir", "Machine")
        $env:Path += ";$adbDir"
    }
    Log "ADB installed"
}

# === Step 4: Download agent ===
Log "Downloading agent package..."
New-Item -ItemType Directory -Force -Path $INSTALL_DIR | Out-Null

try {
    $agentTar = "$env:TEMP\testfarm-agent.tar.gz"
    Invoke-WebRequest -Uri "$NAS_BASE_URL/agent/testfarm-agent.tar.gz" -OutFile $agentTar -ErrorAction Stop
    tar -xzf $agentTar -C $INSTALL_DIR --strip-components=1
    Remove-Item $agentTar -ErrorAction SilentlyContinue
    Log "Agent downloaded from NAS"
} catch {
    Warn "Agent package not found on NAS. Copying from local..."
    $scriptDir = Split-Path -Parent $PSScriptRoot
    $agentSrc = Join-Path $scriptDir "agent"
    if (Test-Path $agentSrc) {
        Copy-Item -Path "$agentSrc\*" -Destination $INSTALL_DIR -Recurse -Force
    } else {
        Error "Agent source not found"
    }
}

# === Step 5: Install dependencies ===
Log "Installing dependencies..."
Set-Location $INSTALL_DIR
npm install --production

# === Step 6: Register with server ===
Log "Registering with TestFarm server..."

$hostname = $env:COMPUTERNAME
$os = "windows"
$osVersion = (Get-CimInstance Win32_OperatingSystem).Caption
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.PrefixOrigin -ne "WellKnown" } | Select-Object -First 1).IPAddress

$body = @{
    hostname  = $hostname
    os        = $os
    osVersion = $osVersion
    ip        = $ip
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "$SERVER_URL/api/agents/register" `
        -Method Post `
        -ContentType "application/json" `
        -Headers @{ "X-Registration-Token" = $REG_TOKEN } `
        -Body $body
} catch {
    Error "Failed to register with server: $_"
}

$COMPUTER_ID = $response.data.computerId
$AGENT_KEY = $response.data.agentKey
$WS_URL = $response.data.serverWsUrl

Log "Registered! Computer ID: $COMPUTER_ID"

# === Step 7: Save config ===
New-Item -ItemType Directory -Force -Path $CONFIG_DIR | Out-Null

$config = @{
    serverUrl      = $SERVER_URL
    serverWsUrl    = $WS_URL
    agentKey       = $AGENT_KEY
    computerId     = $COMPUTER_ID
    adbPath        = "adb"
    scrcpyPort     = 8886
    pollIntervalMs = 5000
} | ConvertTo-Json

Set-Content -Path "$CONFIG_DIR\agent-config.json" -Value $config

Log "Config saved to $CONFIG_DIR\agent-config.json"

# === Step 8: Create Windows Service (via Task Scheduler) ===
Log "Setting up scheduled task..."

# Set environment variable for the agent
[System.Environment]::SetEnvironmentVariable("TESTFARM_CONFIG_DIR", $CONFIG_DIR, "Machine")
$env:TESTFARM_CONFIG_DIR = $CONFIG_DIR

$taskAction = New-ScheduledTaskAction `
    -Execute "node.exe" `
    -Argument "dist\index.js" `
    -WorkingDirectory $INSTALL_DIR

$taskTrigger = New-ScheduledTaskTrigger -AtStartup
$taskSettings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)
$taskPrincipal = New-ScheduledTaskPrincipal -UserId "$env:USERNAME" -LogonType S4U -RunLevel Highest

Register-ScheduledTask `
    -TaskName "TestFarmAgent" `
    -Action $taskAction `
    -Trigger $taskTrigger `
    -Settings $taskSettings `
    -Principal $taskPrincipal `
    -Description "TestFarm Agent - Remote Device Test Farm" `
    -Force

# Start the task now
Start-ScheduledTask -TaskName "TestFarmAgent"

Log "============================================"
Log "  TestFarm Agent installed successfully!"
Log "  Computer ID: $COMPUTER_ID"
Log "  Task: Get-ScheduledTask -TaskName TestFarmAgent"
Log "============================================"
