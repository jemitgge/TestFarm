import { RecordedAction } from '@testfarm/shared';

export class ActionSequence {
  readonly id: string;
  name: string;
  deviceSerial: string;
  screenResolution?: string;
  userId: string;
  actions: RecordedAction[];
  duration: number;
  actionCount: number;
  readonly createdAt: Date;

  constructor(props: {
    id: string;
    name: string;
    deviceSerial: string;
    screenResolution?: string;
    userId: string;
    actions: RecordedAction[];
    duration: number;
    actionCount: number;
    createdAt?: Date;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.deviceSerial = props.deviceSerial;
    this.screenResolution = props.screenResolution;
    this.userId = props.userId;
    this.actions = props.actions;
    this.duration = props.duration;
    this.actionCount = props.actionCount;
    this.createdAt = props.createdAt ?? new Date();
  }

  rename(newName: string): void {
    this.name = newName;
  }
}
