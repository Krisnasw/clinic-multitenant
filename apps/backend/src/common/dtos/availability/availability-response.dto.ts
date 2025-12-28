import { ApiProperty } from '@nestjs/swagger';
import { TimeSlotDto } from './time-slot.dto';

export class AvailabilityResponseDto {
  @ApiProperty({
    description: 'Service ID that was searched',
    example: 1,
  })
  serviceId: number;

  @ApiProperty({
    description: 'Service name',
    example: 'General Consultation',
  })
  serviceName: string;

  @ApiProperty({
    description: 'Service duration in minutes',
    example: 30,
  })
  durationMin: number;

  @ApiProperty({
    description: 'Buffer time before appointment in minutes',
    example: 5,
  })
  bufferBeforeMin: number;

  @ApiProperty({
    description: 'Buffer time after appointment in minutes',
    example: 5,
  })
  bufferAfterMin: number;

  @ApiProperty({
    description: 'Available time slots',
    type: [TimeSlotDto],
  })
  availableSlots: TimeSlotDto[];

  @ApiProperty({
    description: 'Total number of slots found',
    example: 3,
  })
  totalSlots: number;

  @ApiProperty({
    description: 'Search range start',
    example: '2025-12-29T08:00:00+01:00',
  })
  searchFrom: Date;

  @ApiProperty({
    description: 'Search range end',
    example: '2026-01-05T18:00:00+01:00',
  })
  searchTo: Date;
}
