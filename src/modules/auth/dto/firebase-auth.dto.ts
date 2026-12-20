import { IsEmail, IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FirebaseLoginDto {
  @IsString()
  @ApiProperty({ description: 'Firebase ID token from client-side auth' })
  idToken!: string;
}

export class FirebaseLoginResponseDto {
  @ApiProperty({ description: 'Whether login was successful' })
  valid!: boolean;

  @ApiProperty({ description: 'User role' })
  role!: string;

  @ApiPropertyOptional({ description: 'Current engine type' })
  engineType?: string;

  @ApiPropertyOptional({ description: 'Whether session is scoped' })
  scoped?: boolean;

  @ApiPropertyOptional({ description: 'User ID' })
  userId?: string;

  @ApiPropertyOptional({ description: 'User email' })
  email?: string;

  @ApiPropertyOptional({ description: 'User display name' })
  displayName?: string;
}

export class FirebaseUserDto {
  @ApiProperty({ description: 'User ID' })
  id!: string;

  @ApiProperty({ description: 'User email' })
  email!: string;

  @ApiPropertyOptional({ description: 'User display name' })
  displayName?: string;

  @ApiProperty({ description: 'User role' })
  role!: string;

  @ApiProperty({ description: 'Whether email is verified' })
  isEmailVerified!: boolean;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt!: Date;
}
