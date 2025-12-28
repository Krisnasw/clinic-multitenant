import { TimeSlot } from '../value-objects/time-slot';
import { IWorkingHoursRepository } from '../repositories/working-hours.repository.interface';
import { ITenantRepository } from '../../clinic/repositories/tenant.repository.interface';
import { ConflictResult } from '../../../../common/interfaces';
import { toZonedTime } from 'date-fns-tz';

export interface ServiceConfig {
  id: number;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
}

export interface DoctorInfo {
  id: number;
  tenantId: number;
}

export class ValidationService {
  constructor(
    private readonly workingHoursRepository: IWorkingHoursRepository,
    private readonly tenantRepository: ITenantRepository,
  ) { }

  /**
   * Validates appointment time against all business rules
   */
  async validateAppointmentTime(
    timeSlot: TimeSlot,
    service: ServiceConfig,
    doctor: DoctorInfo,
  ): Promise<ConflictResult> {
    // Validate duration matches service
    const durationResult = this.validateDuration(timeSlot, service);
    if (durationResult.hasConflict) return durationResult;

    // Validate working hours
    const workingHoursResult = await this.validateWorkingHours(timeSlot, doctor);
    if (workingHoursResult.hasConflict) return workingHoursResult;

    // Validate time slot is in the future
    const futureResult = this.validateFutureTime(timeSlot);
    if (futureResult.hasConflict) return futureResult;

    return { hasConflict: false };
  }

  /**
   * Validates buffer times between appointments
   */
  validateBufferTimes(
    requestedSlot: TimeSlot,
    service: ServiceConfig,
    existingAppointments: Array<{ startsAt: Date; endsAt: Date; service: ServiceConfig }>,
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
   * Validates that appointment duration matches service duration
   */
  private validateDuration(timeSlot: TimeSlot, service: ServiceConfig): ConflictResult {
    const actualDuration = timeSlot.durationInMinutes();
    const expectedDuration = service.durationMin;

    if (actualDuration !== expectedDuration) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: `Appointment duration (${actualDuration} min) does not match service duration (${expectedDuration} min)`,
      };
    }

    return { hasConflict: false };
  }

  /**
   * Validates that appointment is within doctor's working hours
   */
  private async validateWorkingHours(
    timeSlot: TimeSlot,
    doctor: DoctorInfo,
  ): Promise<ConflictResult> {
    // Get tenant timezone
    const tenant = await this.tenantRepository.findById(doctor.tenantId);
    const timezone = tenant?.timezone || 'UTC';

    // Convert appointment times to tenant timezone
    const zonedStart = toZonedTime(timeSlot.start, timezone);
    const zonedEnd = toZonedTime(timeSlot.end, timezone);

    const weekday = zonedStart.getDay();
    const isoWeekday = weekday === 0 ? 7 : weekday; // Convert Sunday from 0 to 7 for ISO weekday

    const workingHours = await this.workingHoursRepository.findByDoctorAndWeekday(
      doctor.id,
      isoWeekday,
    );

    if (!workingHours || workingHours.length === 0) {
      return {
        hasConflict: true,
        conflictType: 'working_hours',
        message: `Doctor does not work on ${this.getDayName(weekday)}`,
        conflictingTime: {
          start: timeSlot.start,
          end: timeSlot.end,
        },
      };
    }

    // Check if appointment falls within any working hours period
    // Use the zoned times for comparison
    const appointmentStart = this.getTimeString(zonedStart);
    const appointmentEnd = this.getTimeString(zonedEnd);

    const isWithinWorkingHours = workingHours.some((wh) => {
      const whStart = this.extractTimeString(wh.startTime);
      const whEnd = this.extractTimeString(wh.endTime);
      return appointmentStart >= whStart && appointmentEnd <= whEnd;
    });

    if (!isWithinWorkingHours) {
      const workingHoursStr = workingHours
        .map((wh) => `${this.extractTimeString(wh.startTime)} - ${this.extractTimeString(wh.endTime)}`)
        .join(', ');

      const firstWh = workingHours[0];
      return {
        hasConflict: true,
        conflictType: 'working_hours',
        message: `Appointment time (${appointmentStart} - ${appointmentEnd}) is outside doctor's working hours (${workingHoursStr})`,
        conflictingTime: {
          start: timeSlot.start,
          end: timeSlot.end,
        },
        details: {
          workingHours: {
            start: this.extractTimeString(firstWh.startTime),
            end: this.extractTimeString(workingHours[workingHours.length - 1].endTime),
          },
        },
      };
    }

    return { hasConflict: false };
  }

  /**
   * Validates that appointment is in the future
   */
  private validateFutureTime(timeSlot: TimeSlot): ConflictResult {
    const now = new Date();

    if (timeSlot.start <= now) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: 'Appointment time must be in the future',
        conflictingTime: {
          start: timeSlot.start,
          end: timeSlot.end,
        },
      };
    }

    return { hasConflict: false };
  }

  /**
   * Validates business rules for appointment
   */
  validateBusinessRules(params: {
    timeSlot: TimeSlot;
    service: ServiceConfig;
    requiresRoom: boolean;
    requiresDevice: boolean;
    roomId?: number;
    deviceIds?: number[];
  }): ConflictResult {
    // Validate room requirement
    if (params.requiresRoom && !params.roomId) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: 'This service requires a room',
      };
    }

    // Validate device requirement
    if (params.requiresDevice && (!params.deviceIds || params.deviceIds.length === 0)) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: 'This service requires at least one device',
      };
    }

    return { hasConflict: false };
  }

  /**
   * Helper to get time string in HH:MM format
   */
  private getTimeString(date: Date): string {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  /**
   * Helper to extract time string from database TIME field
   * Prisma returns TIME as Date with 1970-01-01 UTC
   */
  private extractTimeString(time: Date): string {
    const hours = time.getUTCHours().toString().padStart(2, '0');
    const minutes = time.getUTCMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  /**
   * Helper to get day name
   */
  private getDayName(weekday: number): string {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[weekday];
  }
}
