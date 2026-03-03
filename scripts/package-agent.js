#!/usr/bin/env node

/**
 * Packages the agent into a standalone folder ready for distribution.
 *
 * Output: dist/testfarm-agent/
 *   ├── dist/           (compiled agent JS)
 *   ├── shared/         (compiled shared JS — bundled as local dep)
 *   ├── package.json    (standalone, no workspace refs)
 *   ├── install.ps1     (Windows installer)
 *   └── uninstall.ps1   (Windows uninstaller)
 *
 * Run from project root: npm run package:agent
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'testfarm-agent');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Clean
if (fs.existsSync(OUT)) {
  fs.rmSync(OUT, { recursive: true, force: true });
}
fs.mkdirSync(OUT, { recursive: true });

console.log('[package-agent] Building standalone agent package...');

// 1. Copy agent dist
const agentDist = path.join(ROOT, 'agent', 'dist');
if (!fs.existsSync(agentDist)) {
  console.error('agent/dist not found. Run "npm run build:agent" first.');
  process.exit(1);
}
copyDir(agentDist, path.join(OUT, 'dist'));
console.log('  -> Copied agent/dist');

// 2. Copy shared dist as local package
const sharedDist = path.join(ROOT, 'shared', 'dist');
if (!fs.existsSync(sharedDist)) {
  console.error('shared/dist not found. Run "npm run build:shared" first.');
  process.exit(1);
}
const sharedOut = path.join(OUT, 'shared');
copyDir(sharedDist, sharedOut);

// Create shared package.json
const sharedPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared', 'package.json'), 'utf-8'));
fs.writeFileSync(path.join(sharedOut, 'package.json'), JSON.stringify({
  name: '@testfarm/shared',
  version: sharedPkg.version,
  main: 'index.js',
  types: 'index.d.ts',
}, null, 2));
console.log('  -> Copied shared/dist as local package');

// 3. Copy agent config.ts (needed at runtime for loadConfig)
const agentConfig = path.join(ROOT, 'agent', 'src', 'config.ts');
// Already compiled in dist, skip source

// 4. Pre-place shared into node_modules (avoids symlink issues on Windows)
const nmShared = path.join(OUT, 'node_modules', '@testfarm', 'shared');
copyDir(sharedOut, nmShared);
fs.copyFileSync(path.join(sharedOut, 'package.json'), path.join(nmShared, 'package.json'));
console.log('  -> Pre-placed @testfarm/shared in node_modules');

// 5. Create standalone package.json
const agentPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'agent', 'package.json'), 'utf-8'));
const standalonePkg = {
  name: 'testfarm-agent',
  version: agentPkg.version,
  private: true,
  scripts: {
    start: 'node dist/index.js',
  },
  dependencies: {
    '@testfarm/shared': 'file:./shared',
  },
};

// Copy runtime dependencies (not devDeps, not workspace refs)
for (const [dep, ver] of Object.entries(agentPkg.dependencies || {})) {
  if (dep === '@testfarm/shared') continue; // handled via file: ref above
  standalonePkg.dependencies[dep] = ver;
}

fs.writeFileSync(path.join(OUT, 'package.json'), JSON.stringify(standalonePkg, null, 2));
console.log('  -> Created standalone package.json');

// 6. Create sample config file
const sampleConfig = {
  serverUrl: 'http://SERVER_IP:3001',
  registrationToken: 'YOUR_REGISTRATION_TOKEN',
};
fs.writeFileSync(path.join(OUT, 'agent-config.json.example'), JSON.stringify(sampleConfig, null, 2));
console.log('  -> Created agent-config.json.example');

// 7. Copy installer scripts
const installersDir = path.join(ROOT, 'installers');
if (fs.existsSync(path.join(installersDir, 'install-windows.ps1'))) {
  fs.copyFileSync(
    path.join(installersDir, 'install-windows.ps1'),
    path.join(OUT, 'install.ps1'),
  );
  console.log('  -> Copied install.ps1');
}
if (fs.existsSync(path.join(installersDir, 'uninstall', 'uninstall-windows.ps1'))) {
  fs.copyFileSync(
    path.join(installersDir, 'uninstall', 'uninstall-windows.ps1'),
    path.join(OUT, 'uninstall.ps1'),
  );
  console.log('  -> Copied uninstall.ps1');
}

console.log(`\n[package-agent] Done! Output: dist/testfarm-agent/`);
console.log('  Copy this folder to the Windows PC and run:');
console.log('  PowerShell (Admin) > .\\install.ps1');
