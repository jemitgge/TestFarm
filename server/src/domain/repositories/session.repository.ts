import { Session } from '../entities/session.entity';

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');

export interface ISessionRepository {
  findById(id: string): Promise<Session | null>;
  findActiveByDeviceId(deviceId: string): Promise<Session | null>;
  findActiveByUserId(userId: string): Promise<Session[]>;
  findAll(limit?: number, offset?: number): Promise<Session[]>;
  save(session: Session): Promise<Session>;
  update(session: Session): Promise<Session>;
  endAllActive(): Promise<void>;
  endActiveByDeviceIds(deviceIds: string[]): Promise<void>;
}
