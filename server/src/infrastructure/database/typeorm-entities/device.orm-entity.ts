import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { DeviceStatus } from '@testfarm/shared';
import { ComputerOrmEntity } from './computer.orm-entity';

@Entity('devices')
@Unique(['computerId', 'serial'])
export class DeviceOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'computer_id' })
  computerId: string;

  @Column({ length: 255 })
  serial: string;

  @Column({ length: 255, nullable: true })
  model: string;

  @Column({ length: 255, nullable: true })
  manufacturer: string;

  @Column({ name: 'os_version', length: 50, nullable: true })
  osVersion: string;

  @Column({ length: 20, default: DeviceStatus.OFFLINE })
  status: DeviceStatus;

  @Column({ name: 'screen_resolution', length: 20, nullable: true })
  screenResolution: string;

  @Column({ name: 'battery_level', type: 'int', nullable: true })
  batteryLevel: number;

  @Column({ name: 'ram_size', length: 20, nullable: true })
  ramSize: string;

  @Column({ length: 255, nullable: true })
  nickname: string;

  @Column({ length: 100, nullable: true })
  team: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => ComputerOrmEntity, (computer) => computer.devices, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'computer_id' })
  computer: ComputerOrmEntity;
}
