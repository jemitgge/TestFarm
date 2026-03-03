#!/bin/bash
set -e

echo "=== TestFarm Dev Container Starting ==="

# Install Node.js if not present
if ! command -v node &> /dev/null; then
  echo "Installing Node.js 20..."
  apt-get update
  apt-get install -y curl ca-certificates
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
  apt-get clean
  rm -rf /var/lib/apt/lists/*
  echo "Node.js $(node --version) installed"
fi

# Install dependencies if needed
if [ ! -d "node_modules/@nestjs" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Build shared package
echo "Building shared package..."
npm run build:shared

# Start server (watch mode) and client (Vite dev server) simultaneously
echo "Starting dev servers..."
echo "  Server: http://localhost:3001"
echo "  Client: http://localhost:3002"
npm run dev:server &
npm run dev:client &

# Wait for any process to exit
wait
