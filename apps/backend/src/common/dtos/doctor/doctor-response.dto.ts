import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class DoctorResponseDto {
  @ApiProperty({ example: 1 })
  @Expose()
  id: number;

  @ApiProperty({ example: 1 })
  @Expose()
  tenantId: number;

  @ApiProperty({ example: 'John' })
  @Expose()
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @Expose()
  lastName: string;

  @ApiProperty({ example: 'john.doe@clinic.com' })
  @Expose()
  email: string;

  @ApiProperty({ example: 'Cardiology', required: false })
  @Expose()
  specialization?: string | null;

  @ApiProperty({ example: true })
  @Expose()
  isActive: boolean;

  @ApiProperty({ example: '2025-12-28T10:00:00Z' })
  @Expose()
  createdAt: Date;

  @ApiProperty({ example: '2025-12-28T10:00:00Z' })
  @Expose()
  updatedAt: Date;
}
