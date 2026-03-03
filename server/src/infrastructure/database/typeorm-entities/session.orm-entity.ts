import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { SessionStatus } from '@testfarm/shared';
import { UserOrmEntity } from './user.orm-entity';
import { DeviceOrmEntity } from './device.orm-entity';

@Entity('sessions')
export class SessionOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ name: 'device_id' })
  deviceId: string;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date;

  @Column({ length: 20, default: SessionStatus.ACTIVE })
  status: SessionStatus;

  @Column({ name: 'input_count', type: 'int', default: 0 })
  inputCount: number;

  @Column({ name: 'action_summary', type: 'text', nullable: true })
  actionSummary: string;

  @ManyToOne(() => UserOrmEntity)
  @JoinColumn({ name: 'user_id' })
  user: UserOrmEntity;

  @ManyToOne(() => DeviceOrmEntity)
  @JoinColumn({ name: 'device_id' })
  device: DeviceOrmEntity;
}
