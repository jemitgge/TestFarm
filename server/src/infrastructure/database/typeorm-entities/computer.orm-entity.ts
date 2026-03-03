import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { ComputerStatus } from '@testfarm/shared';
import { DeviceOrmEntity } from './device.orm-entity';

@Entity('computers')
export class ComputerOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 255, nullable: true })
  hostname: string;

  @Column({ length: 45, nullable: true })
  ip: string;

  @Column({ length: 50, nullable: true })
  os: string;

  @Column({ name: 'agent_key', length: 255, unique: true })
  agentKey: string;

  @Column({ length: 20, default: ComputerStatus.DISCONNECTED })
  status: ComputerStatus;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => DeviceOrmEntity, (device) => device.computer)
  devices: DeviceOrmEntity[];
}
