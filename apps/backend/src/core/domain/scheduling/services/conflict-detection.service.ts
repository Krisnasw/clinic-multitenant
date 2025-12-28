import { TimeSlot } from '../value-objects/time-slot';
import { IAppointmentRepository } from '../repositories/appointment.repository.interface';
import { IBreakRepository, ResourceType } from '../repositories/break.repository.interface';
import { ConflictResult } from '../../../../common/interfaces';
import { ServiceConfig } from './validation.service';
import { ResilientDatabase } from '../../../../common/decorators';

export class ConflictDetectionService {
  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly breakRepository: IBreakRepository,
  ) {}

  @ResilientDatabase()
  async checkConflicts(
    tenantId: number,
    doctorId: number,
    roomId: number,
    deviceIds: number[],
    timeSlot: TimeSlot,
    service?: ServiceConfig,
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    // Check doctor conflicts (including buffer times if service provided)
    const doctorConflict = await this.checkDoctorConflict(
      tenantId,
      doctorId,
      timeSlot,
      service,
      excludeAppointmentId,
    );
    if (doctorConflict.hasConflict) return doctorConflict;

    const roomConflict = await this.checkRoomConflict(
      tenantId,
      roomId,
      timeSlot,
      excludeAppointmentId,
    );
    if (roomConflict.hasConflict) return roomConflict;

    for (const deviceId of deviceIds) {
      const deviceConflict = await this.checkDeviceConflict(
        tenantId,
        deviceId,
        timeSlot,
        excludeAppointmentId,
      );
      if (deviceConflict.hasConflict) return deviceConflict;
    }

    const breakConflict = await this.checkBreakConflicts(
      tenantId,
      doctorId,
      roomId,
      deviceIds,
      timeSlot,
    );
    if (breakConflict.hasConflict) return breakConflict;

    return { hasConflict: false };
  }

  private async checkDoctorConflict(
    tenantId: number,
    doctorId: number,
    timeSlot: TimeSlot,
    service?: ServiceConfig,
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    // Expand time slot to include buffer times if service is provided
    const searchSlot = service
      ? this.expandTimeSlotWithBuffer(timeSlot, service)
      : timeSlot;

    const appointments = await this.appointmentRepository.findByDoctorAndTimeRange(
      doctorId,
      tenantId,
      searchSlot,
    );

    const conflicting = appointments.find(
      (apt) =>
        apt.id !== excludeAppointmentId &&
        apt.status !== 'cancelled' &&
        this.overlaps(apt.startsAt, apt.endsAt, timeSlot),
    );

    if (conflicting) {
      return {
        hasConflict: true,
        conflictType: 'doctor',
        conflictingAppointmentId: conflicting.id,
        message: 'Doctor is not available at this time',
        conflictingTime: {
          start: conflicting.startsAt,
          end: conflicting.endsAt,
        },
        details: {
          resourceType: 'doctor',
          resourceId: doctorId,
        },
      };
    }

    // Check buffer time violations if service is provided
    if (service && (service.bufferBeforeMin > 0 || service.bufferAfterMin > 0)) {
      const bufferConflict = this.checkBufferTimeConflict(
        timeSlot,
        service,
        appointments.filter((apt) => apt.status !== 'cancelled'),
      );
      if (bufferConflict.hasConflict) {
        return {
          ...bufferConflict,
          details: {
            ...bufferConflict.details,
            resourceType: 'doctor',
            resourceId: doctorId,
          },
        };
      }
    }

    return { hasConflict: false };
  }

  private async checkRoomConflict(
    tenantId: number,
    roomId: number,
    timeSlot: TimeSlot,
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    const appointments = await this.appointmentRepository.findByRoomAndTimeRange(
      roomId,
      tenantId,
      timeSlot,
    );

    const conflicting = appointments.find(
      (apt) =>
        apt.id !== excludeAppointmentId &&
        apt.status !== 'cancelled' &&
        this.overlaps(apt.startsAt, apt.endsAt, timeSlot),
    );

    if (conflicting) {
      return {
        hasConflict: true,
        conflictType: 'room',
        conflictingAppointmentId: conflicting.id,
        message: 'Room is not available at this time',
        conflictingTime: {
          start: conflicting.startsAt,
          end: conflicting.endsAt,
        },
        details: {
          resourceType: 'room',
          resourceId: roomId,
        },
      };
    }

    return { hasConflict: false };
  }

  private async checkDeviceConflict(
    tenantId: number,
    deviceId: number,
    timeSlot: TimeSlot,
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    const appointments = await this.appointmentRepository.findByDeviceAndTimeRange(
      deviceId,
      tenantId,
      timeSlot,
    );

    const conflicting = appointments.find(
      (apt) =>
        apt.id !== excludeAppointmentId &&
        apt.status !== 'cancelled' &&
        this.overlaps(apt.startsAt, apt.endsAt, timeSlot),
    );

    if (conflicting) {
      return {
        hasConflict: true,
        conflictType: 'device',
        conflictingAppointmentId: conflicting.id,
        message: 'Device is not available at this time',
        conflictingTime: {
          start: conflicting.startsAt,
          end: conflicting.endsAt,
        },
        details: {
          resourceType: 'device',
          resourceId: deviceId,
        },
      };
    }

    return { hasConflict: false };
  }

  private async checkBreakConflicts(
    tenantId: number,
    doctorId: number,
    roomId: number,
    deviceIds: number[],
    timeSlot: TimeSlot,
  ): Promise<ConflictResult> {
    const doctorBreaks = await this.breakRepository.findByResourceAndTimeRange(
      ResourceType.DOCTOR,
      doctorId,
      tenantId,
      timeSlot,
    );

    const conflictingDoctorBreak = doctorBreaks.find((brk) =>
      this.overlaps(brk.startsAt, brk.endsAt, timeSlot),
    );

    if (conflictingDoctorBreak) {
      return {
        hasConflict: true,
        conflictType: 'break',
        message: 'Doctor has a break during this time',
        conflictingTime: {
          start: conflictingDoctorBreak.startsAt,
          end: conflictingDoctorBreak.endsAt,
        },
        details: {
          resourceType: 'doctor',
          resourceId: doctorId,
        },
      };
    }

    const roomBreaks = await this.breakRepository.findByResourceAndTimeRange(
      ResourceType.ROOM,
      roomId,
      tenantId,
      timeSlot,
    );

    const conflictingRoomBreak = roomBreaks.find((brk) =>
      this.overlaps(brk.startsAt, brk.endsAt, timeSlot),
    );

    if (conflictingRoomBreak) {
      return {
        hasConflict: true,
        conflictType: 'break',
        message: 'Room has a break during this time',
        conflictingTime: {
          start: conflictingRoomBreak.startsAt,
          end: conflictingRoomBreak.endsAt,
        },
        details: {
          resourceType: 'room',
          resourceId: roomId,
        },
      };
    }

    for (const deviceId of deviceIds) {
      const deviceBreaks = await this.breakRepository.findByResourceAndTimeRange(
        ResourceType.DEVICE,
        deviceId,
        tenantId,
        timeSlot,
      );

      const conflictingDeviceBreak = deviceBreaks.find((brk) =>
        this.overlaps(brk.startsAt, brk.endsAt, timeSlot),
      );

      if (conflictingDeviceBreak) {
        return {
          hasConflict: true,
          conflictType: 'break',
          message: 'Device has a break during this time',
          conflictingTime: {
            start: conflictingDeviceBreak.startsAt,
            end: conflictingDeviceBreak.endsAt,
          },
          details: {
            resourceType: 'device',
            resourceId: deviceId,
          },
        };
      }
    }

    return { hasConflict: false };
  }

  /**
   * Check buffer time conflicts between appointments
   */
  private checkBufferTimeConflict(
    requestedSlot: TimeSlot,
    service: ServiceConfig,
    existingAppointments: Array<{ startsAt: Date; endsAt: Date }>,
  ): ConflictResult {
    for (const existing of existingAppointments) {
      // Check if requested slot is before existing appointment
      if (requestedSlot.end <= existing.startsAt) {
        const requiredBufferAfter = service.bufferAfterMin;
        const actualGap = (existing.startsAt.getTime() - requestedSlot.end.getTime()) / (1000 * 60);

        if (actualGap < requiredBufferAfter) {
          return {
            hasConflict: true,
            conflictType: 'buffer',
            message: `Insufficient buffer time after appointment. Required: ${requiredBufferAfter} minutes, Available: ${Math.floor(actualGap)} minutes`,
            conflictingTime: {
              start: existing.startsAt,
              end: existing.endsAt,
            },
            details: {
              bufferRequired: {
                before: service.bufferBeforeMin,
                after: service.bufferAfterMin,
              },
            },
          };
        }
      }

      // Check if requested slot is after existing appointment
      if (requestedSlot.start >= existing.endsAt) {
        const requiredBufferBefore = service.bufferBeforeMin;
        const actualGap = (requestedSlot.start.getTime() - existing.endsAt.getTime()) / (1000 * 60);

        if (actualGap < requiredBufferBefore) {
          return {
            hasConflict: true,
            conflictType: 'buffer',
            message: `Insufficient buffer time before appointment. Required: ${requiredBufferBefore} minutes, Available: ${Math.floor(actualGap)} minutes`,
            conflictingTime: {
              start: existing.startsAt,
              end: existing.endsAt,
            },
            details: {
              bufferRequired: {
                before: service.bufferBeforeMin,
                after: service.bufferAfterMin,
              },
            },
          };
        }
      }
    }

    return { hasConflict: false };
  }

  /**
   * Expand time slot to include buffer times for searching
   */
  private expandTimeSlotWithBuffer(timeSlot: TimeSlot, service: ServiceConfig): TimeSlot {
    const expandedStart = new Date(
      timeSlot.start.getTime() - service.bufferBeforeMin * 60 * 1000,
    );
    const expandedEnd = new Date(
      timeSlot.end.getTime() + service.bufferAfterMin * 60 * 1000,
    );
    return new TimeSlot(expandedStart, expandedEnd);
  }

  private overlaps(start: Date, end: Date, timeSlot: TimeSlot): boolean {
    return start < timeSlot.end && end > timeSlot.start;
  }
}
