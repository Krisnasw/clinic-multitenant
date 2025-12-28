import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class PatientResponseDto {
  @ApiProperty({ example: 1 })
  @Expose()
  id: number;

  @ApiProperty({ example: 1 })
  @Expose()
  tenantId: number;

  @ApiProperty({ example: 'Jane' })
  @Expose()
  firstName: string;

  @ApiProperty({ example: 'Smith' })
  @Expose()
  lastName: string;

  @ApiProperty({ example: 'jane.smith@example.com', required: false })
  @Expose()
  email?: string | null;

  @ApiProperty({ example: '+1234567890', required: false })
  @Expose()
  phone?: string | null;

  @ApiProperty({ example: '1990-01-15', required: false })
  @Expose()
  dateOfBirth?: Date | null;

  @ApiProperty({ example: '2025-12-28T10:00:00Z' })
  @Expose()
  createdAt: Date;

  @ApiProperty({ example: '2025-12-28T10:00:00Z' })
  @Expose()
  updatedAt: Date;
}
