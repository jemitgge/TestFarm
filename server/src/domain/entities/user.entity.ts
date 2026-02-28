import { UserRole, AuthProvider } from '@testfarm/shared';

export class User {
  readonly id: string;
  email: string;
  name: string;
  picture?: string;
  provider: AuthProvider;
  providerId: string;
  role: UserRole;
  readonly createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id: string;
    email: string;
    name: string;
    picture?: string;
    provider: AuthProvider;
    providerId: string;
    role?: UserRole;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id;
    this.email = props.email;
    this.name = props.name;
    this.picture = props.picture;
    this.provider = props.provider;
    this.providerId = props.providerId;
    this.role = props.role ?? UserRole.VIEWER;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  isAdmin(): boolean {
    return this.role === UserRole.ADMIN;
  }

  canControlDevice(): boolean {
    return this.role === UserRole.ADMIN || this.role === UserRole.TESTER;
  }

  changeRole(role: UserRole): void {
    this.role = role;
    this.updatedAt = new Date();
  }
}
