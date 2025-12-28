import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsDateString, IsOptional, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class AvailabilityQueryDto {
  @ApiProperty({
    description: 'Service ID to search availability for',
    example: 1,
  })
  @IsInt()
  @Type(() => Number)
  serviceId: number;

  @ApiProperty({
    description: 'Start date/time for search range (ISO 8601 with timezone)',
    example: '2025-12-29T08:00:00+01:00',
  })
  @IsDateString()
  from: string;

  @ApiProperty({
    description: 'End date/time for search range (ISO 8601 with timezone)',
    example: '2026-01-05T18:00:00+01:00',
  })
  @IsDateString()
  to: string;

  @ApiProperty({
    description: 'Optional doctor ID to search for specific doctor',
    example: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  doctorId?: number;

  @ApiProperty({
    description: 'Optional array of doctor IDs to search for specific doctors (comma-separated)',
    example: '1,2,3',
    required: false,
  })
  @IsOptional()
  doctorIds?: string;

  @ApiProperty({
    description: 'Maximum number of slots to return',
    example: 3,
    default: 3,
    minimum: 1,
    maximum: 20,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  @Type(() => Number)
  limit?: number;
}
