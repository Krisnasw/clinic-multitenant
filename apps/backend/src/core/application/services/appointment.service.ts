import { IAppointmentRepository } from '../../domain/scheduling/repositories/appointment.repository.interface';
import { IServiceRepository } from '../../domain/clinic/repositories/service.repository.interface';
import { TimeSlot } from '../../domain/scheduling/value-objects/time-slot';
import { ConflictDetectionService } from '../../domain/scheduling/services/conflict-detection.service';
import { ValidationService } from '../../domain/scheduling/services/validation.service';
import {
  SchedulingConflictException,
  WorkingHoursViolationException,
  BufferTimeViolationException,
  InvalidTimeSlotException,
  ResourceNotFoundException,
} from '../../../common/exceptions/scheduling.exceptions';
import { ResilientDatabase } from '../../../common/decorators';

export class AppointmentApplicationService {
  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly serviceRepository: IServiceRepository,
    private readonly conflictDetectionService: ConflictDetectionService,
    private readonly validationService: ValidationService,
  ) {}

  @ResilientDatabase()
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
    // Fetch service configuration
    const service = await this.serviceRepository.findById(params.serviceId, params.tenantId);
    if (!service) {
      throw new ResourceNotFoundException('Service', params.serviceId);
    }

    // Validate appointment time against business rules
    const validationResult = await this.validationService.validateAppointmentTime(
      params.timeSlot,
      {
        id: service.id,
        durationMin: service.durationMin,
        bufferBeforeMin: service.bufferBeforeMin,
        bufferAfterMin: service.bufferAfterMin,
      },
      {
        id: params.doctorId,
        tenantId: params.tenantId,
      },
    );

    if (validationResult.hasConflict) {
      if (validationResult.conflictType === 'working_hours') {
        throw new WorkingHoursViolationException(
          validationResult.message || 'Working hours violation',
          {
            start: params.timeSlot.start,
            end: params.timeSlot.end,
          },
          validationResult.details?.workingHours,
        );
      }
      throw new InvalidTimeSlotException(validationResult.message || 'Invalid time slot');
    }

    // Validate business rules
    const businessRulesResult = this.validationService.validateBusinessRules({
      timeSlot: params.timeSlot,
      service: {
        id: service.id,
        durationMin: service.durationMin,
        bufferBeforeMin: service.bufferBeforeMin,
        bufferAfterMin: service.bufferAfterMin,
      },
      requiresRoom: service.requiresRoom,
      requiresDevice: service.requiresDevice,
      roomId: params.roomId,
      deviceIds: params.deviceIds,
    });

    if (businessRulesResult.hasConflict) {
      throw new InvalidTimeSlotException(businessRulesResult.message || 'Business rule violation');
    }

    // Check for conflicts (including buffer times)
    const conflictResult = await this.conflictDetectionService.checkConflicts(
      params.tenantId,
      params.doctorId,
      params.roomId,
      params.deviceIds,
      params.timeSlot,
      {
        id: service.id,
        durationMin: service.durationMin,
        bufferBeforeMin: service.bufferBeforeMin,
        bufferAfterMin: service.bufferAfterMin,
      },
    );

    if (conflictResult.hasConflict) {
      if (conflictResult.conflictType === 'buffer') {
        throw new BufferTimeViolationException(
          conflictResult.message || 'Buffer time violation',
          conflictResult.details?.bufferRequired || { before: 0, after: 0 },
          conflictResult.conflictingTime,
        );
      }
      throw new SchedulingConflictException(
        conflictResult.message || 'Scheduling conflict detected',
        conflictResult.conflictType as 'doctor' | 'room' | 'device' | 'break',
        conflictResult.conflictingAppointmentId,
        conflictResult.conflictingTime,
        conflictResult.suggestedAlternatives,
      );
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

  @ResilientDatabase()
  async cancelAppointment(id: number, tenantId: number) {
    const appointment = await this.appointmentRepository.findById(id, tenantId);

    if (!appointment) {
      throw new ResourceNotFoundException('Appointment', id);
    }

    if (appointment.tenantId !== tenantId) {
      throw new ResourceNotFoundException('Appointment', id);
    }

    return await this.appointmentRepository.save({
      ...appointment,
      status: 'cancelled',
    });
  }

  @ResilientDatabase()
  async getAppointment(id: number, tenantId: number) {
    return await this.appointmentRepository.findById(id, tenantId);
  }

  @ResilientDatabase()
  async getDoctorSchedule(
    doctorId: number,
    tenantId: number,
    from: Date,
    to: Date,
  ) {
    return await this.appointmentRepository.findByDoctorSchedule(doctorId, tenantId, from, to);
  }
}
