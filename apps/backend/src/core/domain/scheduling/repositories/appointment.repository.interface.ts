import { TimeSlot } from '../value-objects/time-slot';

export interface IAppointmentRepository {
  save(appointment: any): Promise<any>;
  findById(id: number, tenantId: number): Promise<any | null>;
  findByDoctorAndTimeRange(doctorId: number, tenantId: number, timeSlot: TimeSlot): Promise<any[]>;
  findByRoomAndTimeRange(roomId: number, tenantId: number, timeSlot: TimeSlot): Promise<any[]>;
  findByDeviceAndTimeRange(deviceId: number, tenantId: number, timeSlot: TimeSlot): Promise<any[]>;
  findByDoctorSchedule(doctorId: number, tenantId: number, from: Date, to: Date): Promise<any[]>;
  delete(id: number, tenantId: number): Promise<void>;
}
