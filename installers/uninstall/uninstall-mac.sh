#!/bin/bash
set -e

GREEN='\033[0;32m'
NC='\033[0m'

log() { echo -e "${GREEN}[TestFarm]${NC} $1"; }

echo "============================================"
echo "  TestFarm Agent Uninstaller (macOS)"
echo "============================================"
echo ""

read -p "Are you sure you want to uninstall TestFarm Agent? (y/N): " confirm
if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
  echo "Cancelled."
  exit 0
fi

log "Stopping launchd service..."
launchctl unload "$HOME/Library/LaunchAgents/com.testfarm.agent.plist" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/com.testfarm.agent.plist"

log "Removing agent files..."
sudo rm -rf /usr/local/testfarm-agent

log "Removing config..."
rm -rf "$HOME/.testfarm"

log "TestFarm Agent has been uninstalled."
