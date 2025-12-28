import { IAppointmentRepository } from '../../domain/scheduling/repositories/appointment.repository.interface';
import { TimeSlot } from '../../domain/scheduling/value-objects/time-slot';
import { ConflictDetectionService } from '../../domain/scheduling/services/conflict-detection.service';

export class AppointmentApplicationService {
  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly conflictDetectionService: ConflictDetectionService,
  ) {}

  async createAppointment(params: {
    tenantId: number;
    doctorId: number;
    patientId: number;
    serviceId: number;
    roomId: number;
    deviceIds: number[];
    timeSlot: TimeSlot;
    notes?: string;
  }) {
    const conflictResult = await this.conflictDetectionService.checkConflicts(
      params.tenantId,
      params.doctorId,
      params.roomId,
      params.deviceIds,
      params.timeSlot,
    );

    if (conflictResult.hasConflict) {
      throw new Error(conflictResult.message || 'Scheduling conflict detected');
    }

    return await this.appointmentRepository.save({
      tenantId: params.tenantId,
      doctorId: params.doctorId,
      patientId: params.patientId,
      serviceId: params.serviceId,
      roomId: params.roomId,
      deviceIds: params.deviceIds,
      startsAt: params.timeSlot.start,
      endsAt: params.timeSlot.end,
      status: 'scheduled',
      notes: params.notes,
    });
  }

  async cancelAppointment(id: number, tenantId: number) {
    const appointment = await this.appointmentRepository.findById(id, tenantId);

    if (!appointment) {
      throw new Error('Appointment not found');
    }

    if (appointment.tenantId !== tenantId) {
      throw new Error('Unauthorized');
    }

    return await this.appointmentRepository.save({
      ...appointment,
      status: 'cancelled',
    });
  }

  async getAppointment(id: number, tenantId: number) {
    return await this.appointmentRepository.findById(id, tenantId);
  }

  async getDoctorSchedule(
    doctorId: number,
    tenantId: number,
    from: Date,
    to: Date,
  ) {
    return await this.appointmentRepository.findByDoctorSchedule(doctorId, tenantId, from, to);
  }
}
