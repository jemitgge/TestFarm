import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export interface AgentConfig {
  serverUrl: string;
  serverWsUrl: string;
  agentKey: string;
  computerId: string;
  adbPath: string;
  scrcpyPort: number;
  pollIntervalMs: number;
}

const CONFIG_PATH = path.join(
  process.env.TESTFARM_CONFIG_DIR || path.join(os.homedir(), '.testfarm'),
  'agent-config.json',
);

export function loadConfig(): AgentConfig {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error(`Config file not found: ${CONFIG_PATH}`);
    console.error('Run the installer to set up the agent.');
    process.exit(1);
  }

  const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
  const config = JSON.parse(raw);

  return {
    serverUrl: config.serverUrl,
    serverWsUrl: config.serverWsUrl || config.serverUrl.replace(/^http/, 'ws') + '/ws/agent',
    agentKey: config.agentKey,
    computerId: config.computerId,
    adbPath: config.adbPath || 'adb',
    scrcpyPort: config.scrcpyPort || 8886,
    pollIntervalMs: config.pollIntervalMs || 5000,
  };
}

export function saveConfig(config: Partial<AgentConfig>): void {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let existing: Partial<AgentConfig> = {};
  if (fs.existsSync(CONFIG_PATH)) {
    existing = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  }

  const merged = { ...existing, ...config };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2));
}
