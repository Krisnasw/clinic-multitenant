import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type, plainToInstance } from 'class-transformer';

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
  @Type(() => DoctorInfo)
  doctor?: DoctorInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  patientId: number;

  @ApiProperty({ type: PatientInfo })
  @Expose()
  @Type(() => PatientInfo)
  patient?: PatientInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  serviceId: number;

  @ApiProperty({ type: ServiceInfo })
  @Expose()
  @Type(() => ServiceInfo)
  service?: ServiceInfo;

  @ApiProperty({ example: 1 })
  @Expose()
  roomId: number;

  @ApiProperty({ type: RoomInfo })
  @Expose()
  @Type(() => RoomInfo)
  room?: RoomInfo;

  @ApiProperty({ example: [1, 2], type: [Number] })
  @Expose()
  deviceIds: number[];

  @ApiProperty({ type: [DeviceInfo] })
  @Expose()
  @Type(() => DeviceInfo)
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

  /**
   * Static factory method to transform raw appointment entity to DTO
   * Handles nested object mapping and device array transformation
   */
  static fromEntity(appointment: any): AppointmentResponseDto {
    // Prepare the raw object with transformed device arrays
    const raw = {
      ...appointment,
      deviceIds: appointment.appointment_devices?.map((ad: any) => ad.device_id) || [],
      devices: appointment.appointment_devices?.map((ad: any) => ({
        id: ad.devices.id,
        name: ad.devices.name,
        deviceType: ad.devices.deviceType,
      })) || [],
      startsAt: appointment.startsAt?.toISOString?.() || appointment.startsAt,
      endsAt: appointment.endsAt?.toISOString?.() || appointment.endsAt,
      bufferBeforeMin: appointment.service?.bufferBeforeMin || 0,
      bufferAfterMin: appointment.service?.bufferAfterMin || 0,
    };

    // Use class-transformer to map the object to DTO
    return plainToInstance(AppointmentResponseDto, raw, {
      excludeExtraneousValues: true,
      enableImplicitConversion: true,
    });
  }
}
