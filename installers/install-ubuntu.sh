#!/bin/bash
set -e

# ============================================================
# TestFarm Agent - Ubuntu One-Click Installer
# ============================================================

INSTALL_DIR="/opt/testfarm-agent"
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
  echo "  TestFarm Agent Installer (Ubuntu)"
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

# === Step 2: Install Node.js ===
if command -v node &>/dev/null; then
  NODE_VER=$(node --version)
  log "Node.js found: $NODE_VER"
else
  log "Installing Node.js..."
  # Try NAS first
  if curl -sSf "$NAS_BASE_URL/tools/node/node-linux.tar.gz" -o /tmp/node.tar.gz 2>/dev/null; then
    sudo tar -xzf /tmp/node.tar.gz -C /usr/local --strip-components=1
    rm /tmp/node.tar.gz
  else
    # Fallback: official NodeSource
    warn "NAS download failed, using official NodeSource..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
  fi
  log "Node.js installed: $(node --version)"
fi

# === Step 3: Install ADB ===
if command -v adb &>/dev/null; then
  log "ADB found: $(adb version | head -1)"
else
  log "Installing ADB..."
  if [ "$ADB_SOURCE" = "nas" ]; then
    if curl -sSf "$NAS_BASE_URL/tools/adb/platform-tools-linux.zip" -o /tmp/platform-tools.zip 2>/dev/null; then
      sudo apt-get install -y unzip
      sudo unzip -o /tmp/platform-tools.zip -d /opt/
      sudo ln -sf /opt/platform-tools/adb /usr/local/bin/adb
      rm /tmp/platform-tools.zip
      log "ADB installed from NAS"
    else
      warn "NAS download failed, installing from apt..."
      sudo apt-get install -y android-tools-adb
    fi
  else
    sudo apt-get install -y android-tools-adb
  fi
  log "ADB installed: $(adb version | head -1)"
fi

# === Step 4: Download agent ===
log "Downloading agent package..."
sudo mkdir -p "$INSTALL_DIR"

if curl -sSf "$NAS_BASE_URL/agent/testfarm-agent.tar.gz" -o /tmp/testfarm-agent.tar.gz 2>/dev/null; then
  sudo tar -xzf /tmp/testfarm-agent.tar.gz -C "$INSTALL_DIR" --strip-components=1
  rm /tmp/testfarm-agent.tar.gz
  log "Agent downloaded from NAS"
else
  warn "Agent package not found on NAS. Copying from local installer..."
  SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
  AGENT_DIR="$(dirname "$SCRIPT_DIR")/agent"
  if [ -d "$AGENT_DIR" ]; then
    sudo cp -r "$AGENT_DIR"/* "$INSTALL_DIR/"
  else
    error "Agent source not found"
  fi
fi

# === Step 5: Install dependencies ===
log "Installing dependencies..."
cd "$INSTALL_DIR"
sudo npm install --production

# === Step 6: Register with server ===
log "Registering with TestFarm server..."

HOSTNAME=$(hostname)
OS="linux"
OS_VERSION=$(lsb_release -d -s 2>/dev/null || cat /etc/os-release | grep PRETTY_NAME | cut -d'"' -f2)
IP=$(hostname -I | awk '{print $1}')

REGISTER_RESPONSE=$(curl -sSf -X POST "$SERVER_URL/api/agents/register" \
  -H "Content-Type: application/json" \
  -H "X-Registration-Token: $REG_TOKEN" \
  -d "{\"hostname\":\"$HOSTNAME\",\"os\":\"$OS\",\"osVersion\":\"$OS_VERSION\",\"ip\":\"$IP\"}" \
  || error "Failed to register with server")

COMPUTER_ID=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['computerId'])")
AGENT_KEY=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['agentKey'])")
WS_URL=$(echo "$REGISTER_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['serverWsUrl'])")

log "Registered! Computer ID: $COMPUTER_ID"

# === Step 7: Save config ===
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

# === Step 8: Create systemd service ===
log "Setting up systemd service..."

sudo tee /etc/systemd/system/testfarm-agent.service > /dev/null << EOF
[Unit]
Description=TestFarm Agent
After=network.target

[Service]
Type=simple
User=$USER
Environment=TESTFARM_CONFIG_DIR=$CONFIG_DIR
WorkingDirectory=$INSTALL_DIR
ExecStart=$(which node) dist/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable testfarm-agent
sudo systemctl start testfarm-agent

log "============================================"
log "  TestFarm Agent installed successfully!"
log "  Computer ID: $COMPUTER_ID"
log "  Service: systemctl status testfarm-agent"
log "============================================"
