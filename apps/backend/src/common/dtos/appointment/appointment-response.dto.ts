import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class AppointmentResponseDto {
  @ApiProperty({ example: 1 })
  @Expose()
  id: number;

  @ApiProperty({ example: 1 })
  @Expose()
  tenantId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  doctorId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  patientId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  serviceId: number;

  @ApiProperty({ example: 1 })
  @Expose()
  roomId: number;

  @ApiProperty({ example: [1, 2], type: [Number] })
  @Expose()
  deviceIds: number[];

  @ApiProperty({ example: '2025-12-28T10:00:00Z' })
  @Expose()
  startsAt: string;

  @ApiProperty({ example: '2025-12-28T11:00:00Z' })
  @Expose()
  endsAt: string;

  @ApiProperty({ example: 'scheduled' })
  @Expose()
  status: string;

  @ApiProperty({ example: 'Patient has allergies', required: false })
  @Expose()
  notes?: string;
}
