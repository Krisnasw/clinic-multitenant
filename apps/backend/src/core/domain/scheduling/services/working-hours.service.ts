import { IWorkingHoursRepository } from '../repositories/working-hours.repository.interface';
import { TimeSlot } from '../value-objects/time-slot';

export class WorkingHoursService {
  constructor(private readonly workingHoursRepository: IWorkingHoursRepository) {}

  /**
   * Get working hours for a specific doctor on a specific date
   */
  async getWorkingHoursForDate(doctorId: number, date: Date): Promise<{ start: Date; end: Date } | null> {
    const weekday = date.getDay(); // 0 = Sunday, 6 = Saturday
    const workingHours = await this.workingHoursRepository.findByDoctorAndWeekday(doctorId, weekday);

    if (!workingHours || !workingHours.isActive) {
      return null;
    }

    // Convert TIME to Date on the specific day
    const startTime = this.timeToDate(date, workingHours.startTime);
    const endTime = this.timeToDate(date, workingHours.endTime);

    return { start: startTime, end: endTime };
  }

  /**
   * Check if a time slot is within doctor's working hours
   */
  async isWithinWorkingHours(doctorId: number, timeSlot: TimeSlot): Promise<boolean> {
    const workingHours = await this.getWorkingHoursForDate(doctorId, timeSlot.start);

    if (!workingHours) {
      return false;
    }

    // Check if the entire time slot is within working hours
    return timeSlot.start >= workingHours.start && timeSlot.end <= workingHours.end;
  }

  /**
   * Get all working days in a date range for a doctor
   */
  async getWorkingDaysInRange(doctorId: number, from: Date, to: Date): Promise<Date[]> {
    const allWorkingHours = await this.workingHoursRepository.findByDoctor(doctorId);
    const activeWeekdays = new Set(
      allWorkingHours.filter((wh) => wh.isActive).map((wh) => wh.weekday),
    );

    const workingDays: Date[] = [];
    const currentDate = new Date(from);
    currentDate.setHours(0, 0, 0, 0);

    while (currentDate <= to) {
      if (activeWeekdays.has(currentDate.getDay())) {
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
   * Convert TIME column to Date on a specific day
   */
  private timeToDate(date: Date, time: Date): Date {
    const result = new Date(date);
    result.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), 0);
    return result;
  }
}
