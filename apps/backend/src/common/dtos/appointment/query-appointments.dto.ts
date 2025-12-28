import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsDateString, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryAppointmentsDto {
  @ApiProperty({
    description: 'Doctor ID',
    example: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  doctorId?: number;

  @ApiProperty({
    description: 'Start date (ISO 8601)',
    example: '2025-12-28T00:00:00Z',
  })
  @IsDateString()
  from: string;

  @ApiProperty({
    description: 'End date (ISO 8601)',
    example: '2025-12-31T23:59:59Z',
  })
  @IsDateString()
  to: string;
}
