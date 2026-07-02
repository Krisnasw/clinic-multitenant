import { TimeSlot } from '../value-objects/time-slot';
import { IWorkingHoursRepository } from '../repositories/working-hours.repository.interface';
import { ITenantRepository } from '../../clinic/repositories/tenant.repository.interface';
import { ConflictResult } from '../../../../common/interfaces';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';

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

  async validateAppointmentTime(
    timeSlot: TimeSlot,
    service: ServiceConfig,
    doctor: DoctorInfo,
  ): Promise<ConflictResult> {

    const durationResult = this.validateDuration(timeSlot, service);
    if (durationResult.hasConflict) return durationResult;

    const workingHoursResult = await this.validateWorkingHours(timeSlot, doctor);
    if (workingHoursResult.hasConflict) return workingHoursResult;

    const futureResult = this.validateFutureTime(timeSlot);
    if (futureResult.hasConflict) return futureResult;

    return { hasConflict: false };
  }

  validateBufferTimes(
    requestedSlot: TimeSlot,
    service: ServiceConfig,
    existingAppointments: Array<{ startsAt: Date; endsAt: Date; service: ServiceConfig }>,
  ): ConflictResult {
    for (const existing of existingAppointments) {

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

  private async validateWorkingHours(
    timeSlot: TimeSlot,
    doctor: DoctorInfo,
  ): Promise<ConflictResult> {

    const tenant = await this.tenantRepository.findById(doctor.tenantId);
    const timezone = tenant?.timezone || 'UTC';

    const zonedStart = toZonedTime(timeSlot.start, timezone);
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

    // Convert stored working hours to UTC timestamps for consistent comparison
    const isWithinWorkingHours = workingHours.some((wh) => {
      const whStartUTC = this.workingHoursToUTCDate(zonedStart, wh.startTime, timezone);
      const whEndUTC = this.workingHoursToUTCDate(zonedStart, wh.endTime, timezone);
      return timeSlot.start >= whStartUTC && timeSlot.end <= whEndUTC;
    });

    if (!isWithinWorkingHours) {
      const workingHoursStr = workingHours
        .map((wh) => `${this.extractTimeString(wh.startTime)} - ${this.extractTimeString(wh.endTime)}`)
        .join(', ');

      const firstWh = workingHours[0];
      return {
        hasConflict: true,
        conflictType: 'working_hours',
        message: `Appointment time is outside doctor's working hours (${workingHoursStr})`,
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
   * Converts stored working hours (Date with time encoded in UTC) to actual UTC Date
   * for the given reference date in the specified timezone.
   * This mirrors the approach used in WorkingHoursService.timeToDate.
   */
  private workingHoursToUTCDate(referenceZonedDate: Date, storedTime: Date, timezone: string): Date {
    const hours = storedTime.getUTCHours();
    const minutes = storedTime.getUTCMinutes();
    const seconds = storedTime.getUTCSeconds();

    // Set the working hour time as local time on the zoned reference date
    const localDate = new Date(referenceZonedDate);
    localDate.setHours(hours, minutes, seconds, 0);

    // Convert from the timezone-aware local time to UTC
    return fromZonedTime(localDate, timezone);
  }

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

  validateBusinessRules(params: {
    timeSlot: TimeSlot;
    service: ServiceConfig;
    requiresRoom: boolean;
    requiresDevice: boolean;
    roomId?: number;
    deviceIds?: number[];
  }): ConflictResult {

    if (params.requiresRoom && !params.roomId) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: 'This service requires a room',
      };
    }

    if (params.requiresDevice && (!params.deviceIds || params.deviceIds.length === 0)) {
      return {
        hasConflict: true,
        conflictType: 'buffer',
        message: 'This service requires at least one device',
      };
    }

    return { hasConflict: false };
  }

  private extractTimeString(time: Date): string {
    const hours = time.getUTCHours().toString().padStart(2, '0');
    const minutes = time.getUTCMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  private getDayName(weekday: number): string {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[weekday];
  }
}
