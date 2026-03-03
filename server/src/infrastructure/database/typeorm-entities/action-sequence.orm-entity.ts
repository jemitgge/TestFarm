import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { UserOrmEntity } from './user.orm-entity';

@Entity('action_sequences')
export class ActionSequenceOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'device_serial', length: 255 })
  deviceSerial: string;

  @Column({ name: 'screen_resolution', length: 20, nullable: true })
  screenResolution: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ type: 'text' })
  actions: string; // JSON stringified RecordedAction[]

  @Column({ type: 'int' })
  duration: number;

  @Column({ name: 'action_count', type: 'int' })
  actionCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => UserOrmEntity)
  @JoinColumn({ name: 'user_id' })
  user: UserOrmEntity;
}
