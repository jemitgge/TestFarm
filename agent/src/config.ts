import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as http from 'http';
import * as https from 'https';

export interface AgentConfig {
  serverUrl: string;
  serverWsUrl: string;
  agentKey: string;
  computerId: string;
  adbPath: string;
  scrcpyPort: number;
  pollIntervalMs: number;
}

interface RawConfig {
  serverUrl: string;
  registrationToken?: string;
  agentKey?: string;
  computerId?: string;
  serverWsUrl?: string;
  adbPath?: string;
  scrcpyPort?: number;
  pollIntervalMs?: number;
}

const CONFIG_FILE = 'agent-config.json';

function resolveConfigPath(): string {
  // 1. Environment variable (set by installers)
  if (process.env.TESTFARM_CONFIG_DIR) {
    return path.join(process.env.TESTFARM_CONFIG_DIR, CONFIG_FILE);
  }
  // 2. Current working directory (manual/portable setup)
  const cwdPath = path.join(process.cwd(), CONFIG_FILE);
  if (fs.existsSync(cwdPath)) return cwdPath;
  // 3. Home directory (installer default location)
  const homePath = path.join(os.homedir(), '.testfarm', CONFIG_FILE);
  if (fs.existsSync(homePath)) return homePath;
  // Fallback to cwd (for new config creation)
  return cwdPath;
}

const CONFIG_PATH = resolveConfigPath();

export async function loadConfig(): Promise<AgentConfig> {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error(`Config file not found: ${CONFIG_PATH}`);
    console.error('Create agent-config.json with serverUrl and registrationToken.');
    process.exit(1);
  }

  const raw: RawConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

  if (!raw.serverUrl) {
    console.error('agent-config.json: serverUrl is required.');
    process.exit(1);
  }

  // Auto-register if agentKey is missing
  if (!raw.agentKey) {
    if (!raw.registrationToken) {
      console.error('agent-config.json: registrationToken is required for first-time setup.');
      process.exit(1);
    }
    console.log('First run detected — registering with server...');
    const result = await registerAgent(raw.serverUrl, raw.registrationToken);
    raw.agentKey = result.agentKey;
    raw.computerId = result.computerId;
    // Save back to config (keep registrationToken for reference)
    saveConfig({ ...raw, agentKey: result.agentKey, computerId: result.computerId });
    console.log(`Registered! Computer ID: ${result.computerId}`);
  }

  return {
    serverUrl: raw.serverUrl,
    serverWsUrl: raw.serverUrl.replace(/^http/, 'ws') + '/ws/agent',
    agentKey: raw.agentKey,
    computerId: raw.computerId!,
    adbPath: raw.adbPath || 'adb',
    scrcpyPort: raw.scrcpyPort || 8886,
    pollIntervalMs: raw.pollIntervalMs || 5000,
  };
}

async function registerAgent(serverUrl: string, token: string): Promise<{ computerId: string; agentKey: string; serverWsUrl: string }> {
  const body = JSON.stringify({
    hostname: os.hostname(),
    os: os.platform(),
    osVersion: os.release(),
    ip: getLocalIp(),
  });

  const url = new URL('/api/agents/register', serverUrl);
  const client = url.protocol === 'https:' ? https : http;

  return new Promise((resolve, reject) => {
    const req = client.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Registration-Token': token,
      },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 201 && res.statusCode !== 200) {
          reject(new Error(`Registration failed (${res.statusCode}): ${data}`));
          return;
        }
        try {
          const parsed = JSON.parse(data);
          resolve(parsed.data);
        } catch {
          reject(new Error(`Invalid response: ${data}`));
        }
      });
    });
    req.on('error', (err) => reject(new Error(`Cannot reach server: ${err.message}`)));
    req.write(body);
    req.end();
  });
}

function getLocalIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

export function saveConfig(config: Partial<RawConfig>): void {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let existing: Partial<RawConfig> = {};
  if (fs.existsSync(CONFIG_PATH)) {
    existing = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  }

  const merged = { ...existing, ...config };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2));
}
