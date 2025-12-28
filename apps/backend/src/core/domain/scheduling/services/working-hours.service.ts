import { IWorkingHoursRepository } from '../repositories/working-hours.repository.interface';
import { TimeSlot } from '../value-objects/time-slot';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { setHours, setMinutes, setSeconds } from 'date-fns';

export class WorkingHoursService {
  constructor(private readonly workingHoursRepository: IWorkingHoursRepository) {}

  /**
   * Get working hours for a specific doctor on a specific date
   * @param doctorId - Doctor ID
   * @param date - Date in UTC
   * @param timezone - Tenant timezone (e.g., 'Europe/Berlin')
   */
  async getWorkingHoursForDate(
    doctorId: number,
    date: Date,
    timezone: string,
  ): Promise<{ start: Date; end: Date } | null> {
    const weekday = this.getISOWeekday(date, timezone);
    const workingHoursList = await this.workingHoursRepository.findByDoctorAndWeekday(doctorId, weekday);

    if (!workingHoursList || workingHoursList.length === 0) {
      return null;
    }

    // Use the first working hours period (in case there are multiple)
    const workingHours = workingHoursList[0];

    if (!workingHours.isActive) {
      return null;
    }

    // Convert the date to the tenant's timezone
    const zonedDate = toZonedTime(date, timezone);

    // Create start and end times in the tenant's timezone
    const startTime = this.timeToDate(zonedDate, workingHours.startTime, timezone);
    const endTime = this.timeToDate(zonedDate, workingHours.endTime, timezone);

    return { start: startTime, end: endTime };
  }

  /**
   * Check if a time slot is within doctor's working hours
   */
  async isWithinWorkingHours(
    doctorId: number,
    timeSlot: TimeSlot,
    timezone: string,
  ): Promise<boolean> {
    const workingHours = await this.getWorkingHoursForDate(doctorId, timeSlot.start, timezone);

    if (!workingHours) {
      return false;
    }

    // Check if the entire time slot is within working hours
    return timeSlot.start >= workingHours.start && timeSlot.end <= workingHours.end;
  }

  /**
   * Get all working days in a date range for a doctor
   */
  async getWorkingDaysInRange(
    doctorId: number,
    from: Date,
    to: Date,
    timezone: string,
  ): Promise<Date[]> {
    const allWorkingHours = await this.workingHoursRepository.findByDoctor(doctorId);
    const activeWeekdays = new Set(
      allWorkingHours.filter((wh) => wh.isActive).map((wh) => wh.weekday),
    );

    const workingDays: Date[] = [];
    const currentDate = new Date(from);
    currentDate.setHours(0, 0, 0, 0);

    while (currentDate <= to) {
      const isoWeekday = this.getISOWeekday(currentDate, timezone);
      if (activeWeekdays.has(isoWeekday)) {
        workingDays.push(new Date(currentDate));
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return workingDays;
  }

  /**
   * Get working hours for multiple doctors
   */
  async getWorkingHoursForDoctors(doctorIds: number[]): Promise<Map<number, any[]>> {
    const result = new Map<number, any[]>();

    for (const doctorId of doctorIds) {
      const workingHours = await this.workingHoursRepository.findByDoctor(doctorId);
      result.set(doctorId, workingHours.filter((wh) => wh.isActive));
    }

    return result;
  }

  /**
   * Convert TIME column to Date on a specific day in the tenant's timezone
   * @param date - Date in the tenant's timezone
   * @param time - TIME from database (Prisma returns as Date with 1970-01-01 UTC)
   * @param timezone - Tenant timezone
   * @returns Date in UTC representing the time on the given date
   */
  private timeToDate(date: Date, time: Date, timezone: string): Date {
    // Extract hours, minutes, seconds from the TIME column
    const hours = time.getUTCHours();
    const minutes = time.getUTCMinutes();
    const seconds = time.getUTCSeconds();

    // Create a date with the time in the tenant's timezone
    let result = setHours(date, hours);
    result = setMinutes(result, minutes);
    result = setSeconds(result, seconds);

    // Convert from tenant timezone to UTC
    return fromZonedTime(result, timezone);
  }

  /**
   * Convert JavaScript day to ISO weekday (1 = Monday, 7 = Sunday)
   * Takes timezone into account to get the correct day
   */
  private getISOWeekday(date: Date, timezone: string): number {
    const zonedDate = toZonedTime(date, timezone);
    const day = zonedDate.getDay();
    return day === 0 ? 7 : day; // Convert Sunday from 0 to 7
  }
}
