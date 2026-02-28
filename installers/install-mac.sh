#!/bin/bash
set -e

# ============================================================
# TestFarm Agent - macOS One-Click Installer
# ============================================================

INSTALL_DIR="/usr/local/testfarm-agent"
CONFIG_DIR="$HOME/.testfarm"

# === Colors ===
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() { echo -e "${GREEN}[TestFarm]${NC} $1"; }
warn() { echo -e "${YELLOW}[TestFarm]${NC} $1"; }
error() { echo -e "${RED}[TestFarm]${NC} $1"; exit 1; }

# === Step 1: Read NAS config ===
NAS_CONFIG_URL="${TESTFARM_NAS_CONFIG_URL:-}"

if [ -z "$NAS_CONFIG_URL" ]; then
  echo "============================================"
  echo "  TestFarm Agent Installer (macOS)"
  echo "============================================"
  echo ""
  read -p "NAS config URL (e.g., http://nas.company.com/testfarm/testfarm-config.json): " NAS_CONFIG_URL
fi

log "Downloading config from NAS..."
CONFIG_JSON=$(curl -sSf "$NAS_CONFIG_URL" || error "Failed to download config from NAS")

SERVER_URL=$(echo "$CONFIG_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['serverUrl'])")
REG_TOKEN=$(echo "$CONFIG_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['registrationToken'])")
NAS_BASE_URL=$(echo "$CONFIG_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['nasBaseUrl'])")
ADB_SOURCE=$(echo "$CONFIG_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin).get('adbSource','nas'))")

log "Server URL: $SERVER_URL"

# === Step 2: Install Homebrew if missing ===
if ! command -v brew &>/dev/null; then
  log "Installing Homebrew..."
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
fi

# === Step 3: Install Node.js ===
if command -v node &>/dev/null; then
  log "Node.js found: $(node --version)"
else
  log "Installing Node.js..."
  if curl -sSf "$NAS_BASE_URL/tools/node/node-mac.tar.gz" -o /tmp/node.tar.gz 2>/dev/null; then
    sudo tar -xzf /tmp/node.tar.gz -C /usr/local --strip-components=1
    rm /tmp/node.tar.gz
  else
    warn "NAS download failed, using Homebrew..."
    brew install node@20
  fi
  log "Node.js installed: $(node --version)"
fi

# === Step 4: Install ADB ===
if command -v adb &>/dev/null; then
  log "ADB found"
else
  log "Installing ADB..."
  if [ "$ADB_SOURCE" = "nas" ]; then
    if curl -sSf "$NAS_BASE_URL/tools/adb/platform-tools-mac.zip" -o /tmp/platform-tools.zip 2>/dev/null; then
      sudo unzip -o /tmp/platform-tools.zip -d /opt/
      sudo ln -sf /opt/platform-tools/adb /usr/local/bin/adb
      rm /tmp/platform-tools.zip
      log "ADB installed from NAS"
    else
      warn "NAS download failed, using Homebrew..."
      brew install android-platform-tools
    fi
  else
    brew install android-platform-tools
  fi
fi

# === Step 5: Download agent ===
log "Downloading agent package..."
sudo mkdir -p "$INSTALL_DIR"

if curl -sSf "$NAS_BASE_URL/agent/testfarm-agent.tar.gz" -o /tmp/testfarm-agent.tar.gz 2>/dev/null; then
  sudo tar -xzf /tmp/testfarm-agent.tar.gz -C "$INSTALL_DIR" --strip-components=1
  rm /tmp/testfarm-agent.tar.gz
  log "Agent downloaded from NAS"
else
  warn "Agent package not found on NAS. Copying from local..."
  SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
  AGENT_DIR="$(dirname "$SCRIPT_DIR")/agent"
  if [ -d "$AGENT_DIR" ]; then
    sudo cp -r "$AGENT_DIR"/* "$INSTALL_DIR/"
  else
    error "Agent source not found"
  fi
fi

# === Step 6: Install dependencies ===
log "Installing dependencies..."
cd "$INSTALL_DIR"
sudo npm install --production

# === Step 7: Register with server ===
log "Registering with TestFarm server..."

HOSTNAME=$(hostname)
OS="darwin"
OS_VERSION=$(sw_vers -productVersion)
IP=$(ipconfig getifaddr en0 2>/dev/null || echo "127.0.0.1")

REGISTER_RESPONSE=$(curl -sSf -X POST "$SERVER_URL/api/agents/register" \
  -H "Content-Type: application/json" \
  -H "X-Registration-Token: $REG_TOKEN" \
  -d "{\"hostname\":\"$HOSTNAME\",\"os\":\"$OS\",\"osVersion\":\"$OS_VERSION\",\"ip\":\"$IP\"}" \
  || error "Failed to register with server")

COMPUTER_ID=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['computerId'])")
AGENT_KEY=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['agentKey'])")
WS_URL=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['serverWsUrl'])")

log "Registered! Computer ID: $COMPUTER_ID"

# === Step 8: Save config ===
mkdir -p "$CONFIG_DIR"
cat > "$CONFIG_DIR/agent-config.json" << EOF
{
  "serverUrl": "$SERVER_URL",
  "serverWsUrl": "$WS_URL",
  "agentKey": "$AGENT_KEY",
  "computerId": "$COMPUTER_ID",
  "adbPath": "$(which adb)",
  "scrcpyPort": 8886,
  "pollIntervalMs": 5000
}
EOF

log "Config saved to $CONFIG_DIR/agent-config.json"

# === Step 9: Create launchd service ===
log "Setting up launchd service..."

PLIST_PATH="$HOME/Library/LaunchAgents/com.testfarm.agent.plist"

cat > "$PLIST_PATH" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.testfarm.agent</string>
    <key>ProgramArguments</key>
    <array>
        <string>$(which node)</string>
        <string>$INSTALL_DIR/dist/index.js</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$INSTALL_DIR</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>TESTFARM_CONFIG_DIR</key>
        <string>$CONFIG_DIR</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$CONFIG_DIR/agent.log</string>
    <key>StandardErrorPath</key>
    <string>$CONFIG_DIR/agent-error.log</string>
</dict>
</plist>
EOF

launchctl load "$PLIST_PATH"

log "============================================"
log "  TestFarm Agent installed successfully!"
log "  Computer ID: $COMPUTER_ID"
log "  Service: launchctl list com.testfarm.agent"
log "============================================"
