import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';
import { mainDateColumnType } from '../../../common/utils/column-types';

@Entity('users')
@Index('UQ_users_email', ['email'], { unique: true })
@Index('UQ_users_firebaseUid', ['firebaseUid'], { unique: true })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  firebaseUid!: string | null;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  displayName!: string | null;

  @Column({ type: 'varchar', length: 50, default: 'viewer' })
  role!: 'admin' | 'operator' | 'viewer';

  @Column({ type: 'boolean', default: false })
  isEmailVerified!: boolean;

  @CreateDateColumn({ type: mainDateColumnType() })
  createdAt!: Date;

  @UpdateDateColumn({ type: mainDateColumnType() })
  updatedAt!: Date;
}
