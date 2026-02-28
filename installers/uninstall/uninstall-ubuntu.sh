#!/bin/bash
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

log() { echo -e "${GREEN}[TestFarm]${NC} $1"; }

echo "============================================"
echo "  TestFarm Agent Uninstaller (Ubuntu)"
echo "============================================"
echo ""

read -p "Are you sure you want to uninstall TestFarm Agent? (y/N): " confirm
if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
  echo "Cancelled."
  exit 0
fi

log "Stopping service..."
sudo systemctl stop testfarm-agent 2>/dev/null || true
sudo systemctl disable testfarm-agent 2>/dev/null || true
sudo rm -f /etc/systemd/system/testfarm-agent.service
sudo systemctl daemon-reload

log "Removing agent files..."
sudo rm -rf /opt/testfarm-agent

log "Removing config..."
rm -rf "$HOME/.testfarm"

log "TestFarm Agent has been uninstalled."
