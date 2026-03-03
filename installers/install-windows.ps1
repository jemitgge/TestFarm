# ============================================================
# TestFarm Agent - Windows One-Click Installer (PowerShell)
#
# Usage:
#   1. npm run package:agent  (dist/testfarm-agent/ 생성)
#   2. 해당 폴더를 윈도우 PC에 복사
#   3. agent-config.json에 serverUrl, registrationToken 입력
#   4. PowerShell 관리자 권한 실행:
#        Set-ExecutionPolicy Bypass -Scope Process -Force
#        .\install.ps1
#
# 이 스크립트는 dist/testfarm-agent/ 폴더 안에 포함되어 배포됩니다.
# ============================================================

#Requires -RunAsAdministrator

$ErrorActionPreference = "Stop"

# Paths are configured after source detection (Step 0)

function Log($msg) { Write-Host "[TestFarm] $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[TestFarm] $msg" -ForegroundColor Yellow }
function Err($msg) { Write-Host "[TestFarm] ERROR: $msg" -ForegroundColor Red; exit 1 }

# ============================================================
# Banner
# ============================================================
Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "    TestFarm Agent Installer (Windows)        " -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================
# Step 0: Detect source (standalone package or full project?)
# ============================================================
$SCRIPT_DIR = $PSScriptRoot
if (-not $SCRIPT_DIR) { $SCRIPT_DIR = (Get-Location).Path }

# Standalone package has dist/ and shared/ and package.json in same dir
$isStandalone = (Test-Path (Join-Path $SCRIPT_DIR "dist")) -and
                (Test-Path (Join-Path $SCRIPT_DIR "shared")) -and
                (Test-Path (Join-Path $SCRIPT_DIR "package.json"))

if ($isStandalone) {
    Log "Standalone agent package detected"
} else {
    Err "This script must be run from the testfarm-agent package folder.`nRun 'npm run package:agent' on the server first to create the package."
}

# All paths relative to the script (execution) directory
$AGENT_DIR = $SCRIPT_DIR
$CONFIG_DIR = $SCRIPT_DIR
$ADB_DIR = Join-Path $SCRIPT_DIR "platform-tools"

# ============================================================
# Step 1: Get server info
# ============================================================
# Priority: agent-config.json > NAS env var > interactive prompt
$configFile = Join-Path $SCRIPT_DIR "agent-config.json"
$ALREADY_REGISTERED = $false
if (Test-Path $configFile) {
    $existingConfig = Get-Content $configFile -Raw | ConvertFrom-Json
    if ($existingConfig.serverUrl) { $SERVER_URL = $existingConfig.serverUrl }
    if ($existingConfig.registrationToken) { $REG_TOKEN = $existingConfig.registrationToken }
    # Check if already registered (has real agentKey + computerId)
    if ($existingConfig.agentKey -and $existingConfig.computerId) {
        $ALREADY_REGISTERED = $true
        $AGENT_KEY = $existingConfig.agentKey
        $COMPUTER_ID = $existingConfig.computerId
        Log "Config loaded (already registered: $COMPUTER_ID)"
    } elseif (-not $REG_TOKEN -and $existingConfig.agentKey) {
        # agentKey field used as registration token (first-time setup)
        $REG_TOKEN = $existingConfig.agentKey
    }
    if ($SERVER_URL -and ($REG_TOKEN -or $ALREADY_REGISTERED)) {
        Log "Config loaded from agent-config.json"
    }
}

if (-not $SERVER_URL -or (-not $REG_TOKEN -and -not $ALREADY_REGISTERED)) {
    $NAS_CONFIG_URL = $env:TESTFARM_NAS_CONFIG_URL

    if ($NAS_CONFIG_URL) {
        Log "Using NAS config from env: $NAS_CONFIG_URL"
        try {
            $configJson = Invoke-RestMethod -Uri $NAS_CONFIG_URL -Method Get
        } catch {
            Err "Failed to download config from NAS: $_"
        }
        $SERVER_URL = $configJson.serverUrl
        $REG_TOKEN = $configJson.registrationToken
        $NAS_BASE_URL = $configJson.nasBaseUrl
    } else {
        Write-Host "  Server URL and Registration Token are required." -ForegroundColor White
        Write-Host ""
        $SERVER_URL = Read-Host "  Server URL (e.g., http://192.168.0.8:13001)"
        $SERVER_URL = $SERVER_URL.TrimEnd("/")
        # Ensure http:// prefix
        if ($SERVER_URL -and $SERVER_URL -notmatch "^https?://") {
            $SERVER_URL = "http://$SERVER_URL"
        }
        $REG_TOKEN = Read-Host "  Registration Token"
        $NAS_BASE_URL = $null
    }
}

if (-not $SERVER_URL -or (-not $REG_TOKEN -and -not $ALREADY_REGISTERED)) {
    Err "Server URL and Registration Token are required."
}

Log "Server URL: $SERVER_URL"

# Verify server is reachable
Log "Checking server connectivity..."
try {
    Invoke-RestMethod -Uri "$SERVER_URL/api/health" -Method Get -TimeoutSec 5 | Out-Null
    Log "Server is reachable"
} catch {
    Warn "Server health check failed. Continuing anyway..."
}

# ============================================================
# Step 2: Check / Install Node.js
# ============================================================
Log "Checking Node.js..."
$nodeCheck = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCheck) {
    Log "Node.js found: $(node --version)"
} else {
    Log "Node.js not found. Installing..."

    $nodeInstalled = $false

    # Try NAS first
    if ($NAS_BASE_URL) {
        try {
            $nodeUrl = "$NAS_BASE_URL/tools/node/node-windows.msi"
            $nodeMsi = "$env:TEMP\node-installer.msi"
            Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeMsi -ErrorAction Stop
            Start-Process msiexec.exe -ArgumentList "/i `"$nodeMsi`" /quiet /norestart" -Wait
            $nodeInstalled = $true
            Remove-Item $nodeMsi -ErrorAction SilentlyContinue
        } catch {
            Warn "NAS download failed for Node.js"
        }
    }

    # Fallback to official
    if (-not $nodeInstalled) {
        Log "Downloading Node.js from nodejs.org..."
        $nodeUrl = "https://nodejs.org/dist/v20.18.0/node-v20.18.0-x64.msi"
        $nodeMsi = "$env:TEMP\node-installer.msi"
        Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeMsi
        Start-Process msiexec.exe -ArgumentList "/i `"$nodeMsi`" /quiet /norestart" -Wait
        Remove-Item $nodeMsi -ErrorAction SilentlyContinue
    }

    # Refresh PATH
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")

    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Err "Node.js installation failed. Install manually from https://nodejs.org"
    }
    Log "Node.js installed: $(node --version)"
}

# ============================================================
# Step 3: Check / Install ADB
# ============================================================
Log "Checking ADB..."
$adbCheck = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCheck) {
    Log "ADB found: $(adb version | Select-Object -First 1)"
} else {
    Log "ADB not found. Installing..."

    $adbInstalled = $false
    $adbZip = "$env:TEMP\platform-tools.zip"

    # Try NAS first
    if ($NAS_BASE_URL) {
        try {
            Invoke-WebRequest -Uri "$NAS_BASE_URL/tools/adb/platform-tools-windows.zip" -OutFile $adbZip -ErrorAction Stop
            Expand-Archive -Path $adbZip -DestinationPath $SCRIPT_DIR -Force
            $adbInstalled = $true
        } catch {
            Warn "NAS download failed for ADB"
        }
    }

    # Fallback to Google
    if (-not $adbInstalled) {
        Log "Downloading ADB from Google..."
        Invoke-WebRequest -Uri "https://dl.google.com/android/repository/platform-tools-latest-windows.zip" -OutFile $adbZip
        Expand-Archive -Path $adbZip -DestinationPath $SCRIPT_DIR -Force
    }

    Remove-Item $adbZip -ErrorAction SilentlyContinue

    # Add to system PATH
    $currentPath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    if ($currentPath -notlike "*$ADB_DIR*") {
        [System.Environment]::SetEnvironmentVariable("Path", "$currentPath;$ADB_DIR", "Machine")
        $env:Path += ";$ADB_DIR"
    }
    Log "ADB installed at $ADB_DIR"
}

# ============================================================
# Step 4: Stop existing agent (if running)
# ============================================================
$existingTask = Get-ScheduledTask -TaskName "TestFarmAgent" -ErrorAction SilentlyContinue
if ($existingTask -and $existingTask.State -eq "Running") {
    Log "Stopping existing TestFarm agent..."
    Stop-ScheduledTask -TaskName "TestFarmAgent" -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}

# Kill any remaining node processes running the agent
Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object {
    try { $_.MainModule.FileName -and $_.CommandLine -like "*TestFarm*" } catch { $false }
} | Stop-Process -Force -ErrorAction SilentlyContinue

# Stop ADB server (clean restart)
$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCmd) {
    cmd /c "adb kill-server 2>nul"
}

# ============================================================
# Step 5: Install npm dependencies
# ============================================================
Log "Installing npm dependencies..."
Push-Location $AGENT_DIR
$npmOutput = cmd /c "npm install --omit=dev --install-links 2>&1"
if ($LASTEXITCODE -ne 0) {
    Write-Host $npmOutput
    Err "npm install failed"
}
Pop-Location
Log "Dependencies installed"

# ============================================================
# Step 6: Register with server (skip if already registered)
# ============================================================
if ($ALREADY_REGISTERED) {
    Log "Already registered (Computer ID: $COMPUTER_ID) — skipping registration"
} else {
    Log "Registering agent with server..."

    $hostname = $env:COMPUTERNAME
    $os = "windows"
    $osVersion = (Get-CimInstance Win32_OperatingSystem).Caption
    $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
        $_.InterfaceAlias -notlike "*Loopback*" -and
        $_.PrefixOrigin -ne "WellKnown" -and
        $_.IPAddress -ne "127.0.0.1"
    } | Select-Object -First 1).IPAddress

    $body = @{
        hostname  = $hostname
        os        = $os
        osVersion = $osVersion
        ip        = if ($ip) { $ip } else { "unknown" }
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri "$SERVER_URL/api/agents/register" `
            -Method Post `
            -ContentType "application/json" `
            -Headers @{ "x-registration-token" = $REG_TOKEN } `
            -Body $body
    } catch {
        $errMsg = $_.Exception.Message
        if ($_.Exception.Response) {
            try {
                $reader = [System.IO.StreamReader]::new($_.Exception.Response.GetResponseStream())
                $errBody = $reader.ReadToEnd()
                $reader.Close()
                $errMsg = "$errMsg - $errBody"
            } catch {}
        }
        Err "Failed to register with server: $errMsg"
    }

    $COMPUTER_ID = $response.data.computerId
    $AGENT_KEY = $response.data.agentKey
    Log "Registered! Computer ID: $COMPUTER_ID"
}

# Always derive WS URL from user-provided SERVER_URL
$WS_URL = ($SERVER_URL -replace "^http", "ws") + "/ws/agent"

# ============================================================
# Step 7: Save agent config
# ============================================================
$configObj = @{
    serverUrl      = $SERVER_URL
    agentKey       = $AGENT_KEY
    computerId     = $COMPUTER_ID
    adbPath        = "adb"
    scrcpyPort     = 8886
    pollIntervalMs = 5000
}
if ($REG_TOKEN) { $configObj.registrationToken = $REG_TOKEN }
$config = $configObj | ConvertTo-Json -Depth 3

[System.IO.File]::WriteAllText((Join-Path $CONFIG_DIR "agent-config.json"), $config)
Log "Config saved to $CONFIG_DIR\agent-config.json"

# ============================================================
# Step 8: Register Windows Scheduled Task (auto-start)
# ============================================================
Log "Setting up auto-start task..."

[System.Environment]::SetEnvironmentVariable("TESTFARM_CONFIG_DIR", $CONFIG_DIR, "Machine")
$env:TESTFARM_CONFIG_DIR = $CONFIG_DIR

# Remove old task if exists
Unregister-ScheduledTask -TaskName "TestFarmAgent" -Confirm:$false -ErrorAction SilentlyContinue

# Resolve full path to node.exe for scheduled task
$nodePath = (Get-Command node).Source
$taskAction = New-ScheduledTaskAction `
    -Execute $nodePath `
    -Argument "dist\index.js" `
    -WorkingDirectory $AGENT_DIR

$taskTrigger = New-ScheduledTaskTrigger -AtStartup

$taskSettings = New-ScheduledTaskSettingsSet `
    -RestartCount 999 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Days 365)

$taskPrincipal = New-ScheduledTaskPrincipal -UserId "$env:USERNAME" -LogonType S4U -RunLevel Highest

Register-ScheduledTask `
    -TaskName "TestFarmAgent" `
    -Action $taskAction `
    -Trigger $taskTrigger `
    -Settings $taskSettings `
    -Principal $taskPrincipal `
    -Description "TestFarm Agent - Remote Device Test Farm" `
    -Force

Start-ScheduledTask -TaskName "TestFarmAgent"
Start-Sleep -Seconds 2

$taskStatus = (Get-ScheduledTask -TaskName "TestFarmAgent").State
Log "Task status: $taskStatus"

# ============================================================
# Done!
# ============================================================
Write-Host ""
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host "    TestFarm Agent installed successfully!    " -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Computer ID:  $COMPUTER_ID" -ForegroundColor White
Write-Host "  Agent Key:    $($AGENT_KEY.Substring(0, 20))..." -ForegroundColor White
Write-Host "  Server:       $SERVER_URL" -ForegroundColor White
Write-Host "  WebSocket:    $WS_URL" -ForegroundColor White
Write-Host "  Config:       $CONFIG_DIR\agent-config.json" -ForegroundColor White
Write-Host "  Install Dir:  $AGENT_DIR" -ForegroundColor White
Write-Host ""
Write-Host "  Commands:" -ForegroundColor Yellow
Write-Host "    Check status:  Get-ScheduledTask -TaskName TestFarmAgent" -ForegroundColor Gray
Write-Host "    Stop agent:    Stop-ScheduledTask -TaskName TestFarmAgent" -ForegroundColor Gray
Write-Host "    Start agent:   Start-ScheduledTask -TaskName TestFarmAgent" -ForegroundColor Gray
Write-Host "    Uninstall:     .\uninstall.ps1" -ForegroundColor Gray
Write-Host ""
