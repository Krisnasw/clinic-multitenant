import { ApiProperty } from '@nestjs/swagger';

export class TimeSlotDto {
  @ApiProperty({
    description: 'Start time of the slot',
    example: '2025-12-29T09:00:00+01:00',
    type: String,
  })
  startsAt: Date;

  @ApiProperty({
    description: 'End time of the slot',
    example: '2025-12-29T09:30:00+01:00',
    type: String,
  })
  endsAt: Date;

  @ApiProperty({
    description: 'Doctor ID for this slot',
    example: 1,
  })
  doctorId: number;

  @ApiProperty({
    description: 'Doctor name',
    example: 'Dr. Sarah Schmidt',
    required: false,
  })
  doctorName?: string;

  @ApiProperty({
    description: 'Room ID for this slot',
    example: 12,
    required: false,
  })
  roomId?: number;

  @ApiProperty({
    description: 'Device IDs required for this slot',
    example: [3],
    type: [Number],
    required: false,
  })
  deviceIds?: number[];
}
