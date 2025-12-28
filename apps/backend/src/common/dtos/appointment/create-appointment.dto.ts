import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsDateString, IsOptional, IsString, IsArray, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAppointmentDto {
  @ApiProperty({
    description: 'Doctor ID',
    example: 1,
  })
  @IsInt()
  @Type(() => Number)
  doctorId: number;

  @ApiProperty({
    description: 'Patient ID',
    example: 1,
  })
  @IsInt()
  @Type(() => Number)
  patientId: number;

  @ApiProperty({
    description: 'Service ID',
    example: 1,
  })
  @IsInt()
  @Type(() => Number)
  serviceId: number;

  @ApiProperty({
    description: 'Room ID',
    example: 1,
  })
  @IsInt()
  @Type(() => Number)
  roomId: number;

  @ApiProperty({
    description: 'Device IDs',
    example: [1, 2],
    type: [Number],
  })
  @IsArray()
  @ArrayMinSize(0)
  @IsInt({ each: true })
  @Type(() => Number)
  deviceIds: number[];

  @ApiProperty({
    description: 'Appointment start time (ISO 8601)',
    example: '2025-12-28T10:00:00Z',
  })
  @IsDateString()
  startsAt: string;

  @ApiProperty({
    description: 'Appointment end time (ISO 8601)',
    example: '2025-12-28T11:00:00Z',
  })
  @IsDateString()
  endsAt: string;

  @ApiProperty({
    description: 'Additional notes',
    example: 'Patient has allergies',
    required: false,
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
