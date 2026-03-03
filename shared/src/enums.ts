export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  IN_USE = 'in_use',
  ERROR = 'error',
}

export enum ComputerStatus {
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
}

export enum UserRole {
  ADMIN = 'admin',
  TESTER = 'tester',
  VIEWER = 'viewer',
}

export enum AuthProvider {
  GOOGLE = 'google',
  MICROSOFT = 'microsoft',
}

export enum SessionStatus {
  ACTIVE = 'active',
  ENDED = 'ended',
}

export enum ReservationStatus {
  WAITING = 'waiting',
  NOTIFIED = 'notified',
  CANCELLED = 'cancelled',
}
