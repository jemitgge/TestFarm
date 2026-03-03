import {
  DeviceStatus,
  ComputerStatus,
  UserRole,
  AuthProvider,
  SessionStatus,
  ReservationStatus,
} from './enums';

// --- Domain Types ---

export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: AuthProvider;
  providerId: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface Computer {
  id: string;
  name: string;
  hostname: string;
  ip: string;
  os: string;
  agentKey: string;
  status: ComputerStatus;
  lastSeenAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Device {
  id: string;
  computerId: string;
  serial: string;
  model?: string;
  manufacturer?: string;
  osVersion?: string;
  status: DeviceStatus;
  screenResolution?: string;
  batteryLevel?: number;
  ramSize?: string;
  nickname?: string;
  team?: string;
  notes?: string;
  currentUser?: { id: string; name: string };
  reservationCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  deviceId: string;
  startedAt: Date;
  endedAt?: Date;
  status: SessionStatus;
  inputCount?: number;
  actionSummary?: string;
}

export interface SessionWithUser extends Session {
  userName?: string;
  userEmail?: string;
}

export interface DeviceDetail extends Device {
  computer?: Computer;
  recentSessions: SessionWithUser[];
}

export interface Reservation {
  id: string;
  userId: string;
  deviceId: string;
  status: ReservationStatus;
  createdAt: Date;
  notifiedAt?: Date;
}

// --- Action Sequence ---

export interface RecordedAction {
  type: string;
  timestamp: number; // ms from recording start
  data: InputEvent;
}

export interface ActionSequence {
  id: string;
  name: string;
  deviceSerial: string;
  screenResolution?: string;
  userId: string;
  actions: RecordedAction[];
  duration: number; // total ms
  actionCount: number;
  createdAt: Date;
}

// --- Agent WebSocket Protocol ---

export interface DeviceInfo {
  serial: string;
  model: string;
  manufacturer: string;
  osVersion: string;
  screenResolution?: string;
  batteryLevel?: number;
  ramSize?: string;
  status: DeviceStatus;
}

// Agent → Server messages
export interface AgentHelloMessage {
  type: 'AGENT_HELLO';
  agentKey: string;
  hostname: string;
  os: string;
  osVersion: string;
  ip: string;
}

export interface DevicesSyncMessage {
  type: 'DEVICES_SYNC';
  devices: DeviceInfo[];
}

export interface DeviceConnectedMessage {
  type: 'DEVICE_CONNECTED';
  device: DeviceInfo;
}

export interface DeviceDisconnectedMessage {
  type: 'DEVICE_DISCONNECTED';
  serial: string;
}

export interface ScrcpyReadyMessage {
  type: 'SCRCPY_READY';
  serial: string;
  wsPort: number;
  codec?: 'h264' | 'png';
}

export interface ScrcpyFrameMessage {
  serial: string;
  codec?: string;
  frameType?: string;
}

export type AgentToServerMessage =
  | AgentHelloMessage
  | DevicesSyncMessage
  | DeviceConnectedMessage
  | DeviceDisconnectedMessage
  | ScrcpyReadyMessage;

// Server → Agent messages
export interface AuthOkMessage {
  type: 'AUTH_OK';
  computerId: string;
}

export interface StartScrcpyMessage {
  type: 'START_SCRCPY';
  serial: string;
  requestId: string;
}

export interface StopScrcpyMessage {
  type: 'STOP_SCRCPY';
  serial: string;
}

export interface AuthFailMessage {
  type: 'AUTH_FAIL';
  reason: string;
}

export interface ScrcpyInputMessage {
  type: 'SCRCPY_INPUT';
  serial: string;
  input: InputEvent;
}

export type ServerToAgentMessage =
  | AuthOkMessage
  | StartScrcpyMessage
  | StopScrcpyMessage
  | AuthFailMessage
  | ScrcpyInputMessage;

// --- Input Event ---

export interface InputEvent {
  type: string;
  x?: number;
  y?: number;
  pressure?: number;
  keyCode?: number;
  key?: string;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  duration?: number;
  deltaY?: number;
}

// --- APK Install ---

export type ApkInstallStatus = 'transferring' | 'installing' | 'success' | 'failed';

export interface ApkInstallResultMessage {
  serial: string;
  requestId: string;
  status: ApkInstallStatus;
  message?: string;
}

// --- API DTOs ---

export interface RegisterAgentRequest {
  hostname: string;
  os: string;
  osVersion: string;
  ip: string;
}

export interface RegisterAgentResponse {
  computerId: string;
  agentKey: string;
  serverWsUrl: string;
}

export interface ComputerWithDevices extends Computer {
  devices: Device[];
}

// --- NAS Config ---

export interface NasConfig {
  serverUrl: string;
  registrationToken: string;
  nasBaseUrl: string;
  adbSource: 'nas' | 'official';
  agentVersion: string;
}
