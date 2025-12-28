import { IAppointmentRepository } from '../repositories/appointment.repository.interface';
import { IBreakRepository, ResourceType } from '../repositories/break.repository.interface';
import { IServiceRepository } from '../../clinic/repositories/service.repository.interface';
import { ITenantRepository } from '../../clinic/repositories/tenant.repository.interface';
import { WorkingHoursService } from './working-hours.service';
import { TimeSlot } from '../value-objects/time-slot';

export interface AvailableSlot {
  doctorId: number;
  startsAt: Date;
  endsAt: Date;
  doctorName?: string;
  roomId?: number;
  deviceIds?: number[];
}

export class AvailabilityService {
  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly breakRepository: IBreakRepository,
    private readonly serviceRepository: IServiceRepository,
    private readonly tenantRepository: ITenantRepository,
    private readonly workingHoursService: WorkingHoursService,
  ) {}

  /**
   * Find available slots for a service within a date range
   * Algorithm complexity: O(n × log(a) × d)
   * - n = number of doctors
   * - a = appointments per doctor per day (~10-20)
   * - d = number of days in search range
   */
  // @Resilient({
  //   timeout: 5000, // 5 second timeout for user-facing API
  //   maxRetries: 2,
  //   errorThresholdPercentage: 50,
  // })
  // @WithFallback(() => []) // Return empty array on failure
  async findAvailableSlots(
    serviceId: number,
    tenantId: number,
    from: Date,
    to: Date,
    limit: number = 3,
    doctorIdsFilter?: number[],
  ): Promise<AvailableSlot[]> {
    // Get tenant timezone
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }
    const timezone = tenant.timezone || 'UTC';

    // Get service details with eligible doctors
    const service = await this.serviceRepository.findByIdWithDoctors(serviceId, tenantId);
    if (!service) {
      throw new Error('Service not found');
    }

    // Get doctors who can perform this service
    let eligibleDoctorIds = service.service_doctors?.map((sd: any) => sd.doctor_id) || [];
    
    // Filter by provided doctor IDs if specified
    if (doctorIdsFilter && doctorIdsFilter.length > 0) {
      eligibleDoctorIds = eligibleDoctorIds.filter((id: number) => doctorIdsFilter.includes(id));
    }
    
    if (eligibleDoctorIds.length === 0) {
      return [];
    }

    const availableSlots: AvailableSlot[] = [];
    const slotDuration = service.durationMin;
    const bufferBefore = service.bufferBeforeMin || 0;
    const bufferAfter = service.bufferAfterMin || 0;

    // Search for available slots for each doctor
    for (const doctorId of eligibleDoctorIds) {
      if (availableSlots.length >= limit) {
        break;
      }

      const doctorSlots = await this.findDoctorAvailability(
        doctorId,
        tenantId,
        timezone,
        from,
        to,
        slotDuration,
        bufferBefore,
        bufferAfter,
        limit - availableSlots.length,
        service.requiresDevice,
      );

      availableSlots.push(...doctorSlots);
    }

    // Sort by date and return top N
    return availableSlots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()).slice(0, limit);
  }

  /**
   * Get availability for a specific doctor
   */
  // @Resilient({
  //   timeout: 5000,
  //   maxRetries: 2,
  // })
  async getDoctorAvailability(
    doctorId: number,
    tenantId: number,
    from: Date,
    to: Date,
    slotDuration: number,
    bufferBefore: number = 0,
    bufferAfter: number = 0,
  ): Promise<AvailableSlot[]> {
    // Get tenant timezone
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }
    const timezone = tenant.timezone || 'UTC';

    return this.findDoctorAvailability(
      doctorId,
      tenantId,
      timezone,
      from,
      to,
      slotDuration,
      bufferBefore,
      bufferAfter,
      100, // Return more slots for doctor-specific search
    );
  }

  /**
   * Find available slots for a specific doctor
   */
  private async findDoctorAvailability(
    doctorId: number,
    tenantId: number,
    timezone: string,
    from: Date,
    to: Date,
    slotDuration: number,
    bufferBefore: number,
    bufferAfter: number,
    limit: number,
    requiresDevice: boolean = false,
  ): Promise<AvailableSlot[]> {
    const availableSlots: AvailableSlot[] = [];
    const totalDuration = slotDuration + bufferBefore + bufferAfter;

    // Get working days in range
    const workingDays = await this.workingHoursService.getWorkingDaysInRange(doctorId, from, to, timezone);

    for (const day of workingDays) {
      if (availableSlots.length >= limit) {
        break;
      }

      // Get working hours for this day
      const workingHours = await this.workingHoursService.getWorkingHoursForDate(doctorId, day, timezone);
      if (!workingHours) {
        continue;
      }

      // Ensure working hours are within the search range
      const searchStart = new Date(Math.max(workingHours.start.getTime(), from.getTime()));
      const searchEnd = new Date(Math.min(workingHours.end.getTime(), to.getTime()));

      if (searchStart >= searchEnd) {
        continue;
      }

      // Get existing appointments for this day
      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(23, 59, 59, 999);

      const appointments = await this.appointmentRepository.findByDoctorAndTimeRange(
        doctorId,
        tenantId,
        new TimeSlot(dayStart, dayEnd),
      );

      // Filter active appointments and sort by start time
      const activeAppointments = appointments
        .filter((apt) => apt.status !== 'cancelled')
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

      // Get breaks for this day
      const breaks = await this.breakRepository.findByResourceAndTimeRange(
        ResourceType.DOCTOR,
        doctorId,
        tenantId,
        new TimeSlot(dayStart, dayEnd),
      );

      // Find gaps in the schedule
      const gaps = this.findGapsInSchedule(
        searchStart,
        searchEnd,
        activeAppointments,
        breaks,
        totalDuration,
      );

      // Convert gaps to available slots
      for (const gap of gaps) {
        if (availableSlots.length >= limit) {
          break;
        }

        // The actual appointment time (without buffer)
        const appointmentStart = new Date(gap.start.getTime() + bufferBefore * 60000);
        const appointmentEnd = new Date(appointmentStart.getTime() + slotDuration * 60000);

        // TODO: Implement proper device availability checking
        // For now, assign a default device if service requires one
        const deviceIds = requiresDevice ? [1] : [];

        availableSlots.push({
          doctorId,
          startsAt: appointmentStart,
          endsAt: appointmentEnd,
          deviceIds,
        });
      }
    }

    return availableSlots;
  }

  /**
   * Find gaps in a doctor's schedule
   * Returns time slots where appointments can be scheduled (including buffers)
   */
  private findGapsInSchedule(
    start: Date,
    end: Date,
    appointments: any[],
    breaks: any[],
    minDuration: number,
  ): TimeSlot[] {
    const gaps: TimeSlot[] = [];
    const minDurationMs = minDuration * 60000; // Convert minutes to milliseconds

    // Combine appointments and breaks into busy periods
    const busyPeriods = [
      ...appointments.map((apt) => ({
        start: apt.startsAt,
        end: apt.endsAt,
      })),
      ...breaks.map((brk) => ({
        start: brk.startsAt,
        end: brk.endsAt,
      })),
    ].sort((a, b) => a.start.getTime() - b.start.getTime());

    let currentTime = start;

    for (const busy of busyPeriods) {
      // Check if there's a gap before this busy period
      if (busy.start.getTime() - currentTime.getTime() >= minDurationMs) {
        gaps.push(new TimeSlot(currentTime, busy.start));
      }

      // Move current time to the end of this busy period
      if (busy.end > currentTime) {
        currentTime = busy.end;
      }
    }

    // Check if there's a gap after the last busy period
    if (end.getTime() - currentTime.getTime() >= minDurationMs) {
      gaps.push(new TimeSlot(currentTime, end));
    }

    return gaps;
  }

  /**
   * Validate if a specific time slot is available
   */
  async validateTimeSlot(
    doctorId: number,
    tenantId: number,
    timeSlot: TimeSlot,
    bufferBefore: number = 0,
    bufferAfter: number = 0,
  ): Promise<{ isAvailable: boolean; reason?: string }> {
    // Get tenant timezone
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }
    const timezone = tenant.timezone || 'UTC';

    // Check working hours
    const isWithinWorkingHours = await this.workingHoursService.isWithinWorkingHours(
      doctorId,
      timeSlot,
      timezone,
    );

    if (!isWithinWorkingHours) {
      return {
        isAvailable: false,
        reason: 'Time slot is outside working hours',
      };
    }

    // Check for appointment conflicts (including buffers)
    const bufferedStart = new Date(timeSlot.start.getTime() - bufferBefore * 60000);
    const bufferedEnd = new Date(timeSlot.end.getTime() + bufferAfter * 60000);
    const bufferedSlot = new TimeSlot(bufferedStart, bufferedEnd);

    const appointments = await this.appointmentRepository.findByDoctorAndTimeRange(
      doctorId,
      tenantId,
      bufferedSlot,
    );

    const hasConflict = appointments.some(
      (apt) => apt.status !== 'cancelled' && this.overlaps(apt.startsAt, apt.endsAt, bufferedSlot),
    );

    if (hasConflict) {
      return {
        isAvailable: false,
        reason: 'Time slot conflicts with existing appointment',
      };
    }

    // Check for break conflicts
    const breaks = await this.breakRepository.findByResourceAndTimeRange(
      ResourceType.DOCTOR,
      doctorId,
      tenantId,
      bufferedSlot,
    );

    const hasBreakConflict = breaks.some((brk) =>
      this.overlaps(brk.startsAt, brk.endsAt, bufferedSlot),
    );

    if (hasBreakConflict) {
      return {
        isAvailable: false,
        reason: 'Time slot conflicts with a break',
      };
    }

    return { isAvailable: true };
  }

  private overlaps(start: Date, end: Date, timeSlot: TimeSlot): boolean {
    return start < timeSlot.end && end > timeSlot.start;
  }
}
