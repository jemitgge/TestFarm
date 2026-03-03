import { ActionSequence } from '../entities/action-sequence.entity';

export const ACTION_SEQUENCE_REPOSITORY = Symbol('ACTION_SEQUENCE_REPOSITORY');

export interface IActionSequenceRepository {
  findById(id: string): Promise<ActionSequence | null>;
  findAll(filters?: { deviceSerial?: string; userId?: string }, limit?: number, offset?: number): Promise<ActionSequence[]>;
  save(actionSequence: ActionSequence): Promise<ActionSequence>;
  update(actionSequence: ActionSequence): Promise<ActionSequence>;
  remove(id: string): Promise<void>;
}
