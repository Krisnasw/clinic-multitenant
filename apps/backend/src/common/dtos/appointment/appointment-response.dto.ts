import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

class DoctorInfo {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Sarah' })
  firstName: string;

  @ApiProperty({ example: 'Schmidt' })
  lastName: string;

  @ApiProperty({ example: 'Cardiology' })
  specialization?: string;
}

class PatientInfo {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'John' })
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  lastName: string;

  @ApiProperty({ example: 'john.doe@example.com' })
  email?: string;

  @ApiProperty({ example: '+49 123 456789' })
  phone?: string;
}

class ServiceInfo {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'General Consultation' })
  name: string;

  @ApiProperty({ example: 30 })
  durationMin: number;
}

class RoomInfo {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Consultation Room 1' })
  name: string;

  @ApiProperty({ example: 'R101' })
  roomNumber?: string;
}

class DeviceInfo {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Ultrasound Machine' })
  name: string;

  @ApiProperty({ example: 'ultrasound' })
  deviceType: string;
}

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

  @ApiProperty({ type: DoctorInfo })
  @Expose()
  doctor?: DoctorInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  patientId: number;

  @ApiProperty({ type: PatientInfo })
  @Expose()
  patient?: PatientInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  serviceId: number;

  @ApiProperty({ type: ServiceInfo })
  @Expose()
  service?: ServiceInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  roomId: number;

  @ApiProperty({ type: RoomInfo })
  @Expose()
  room?: RoomInfo;

  @ApiProperty({ example: [1, 2], type: [Number] })
  @Expose()
  deviceIds: number[];

  @ApiProperty({ type: [DeviceInfo] })
  @Expose()
  devices?: DeviceInfo[];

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

  @ApiProperty({ example: 5, description: 'Buffer time before appointment in minutes' })
  @Expose()
  bufferBeforeMin: number;

  @ApiProperty({ example: 10, description: 'Buffer time after appointment in minutes' })
  @Expose()
  bufferAfterMin: number;
}
