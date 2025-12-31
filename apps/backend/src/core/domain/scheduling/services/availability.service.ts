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
  ) { }

  async findAvailableSlots(
    serviceId: number,
    tenantId: number,
    from: Date,
    to: Date,
    limit: number = 3,
    doctorIdsFilter?: number[],
  ): Promise<AvailableSlot[]> {

    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }
    const timezone = tenant.timezone || 'UTC';

    const service = await this.serviceRepository.findByIdWithDoctors(serviceId, tenantId);
    if (!service) {
      throw new Error('Service not found');
    }

    let eligibleDoctorIds = service.service_doctors?.map((sd: any) => sd.doctor_id) || [];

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

    // Collect slots from ALL eligible doctors, then sort and limit
    for (const doctorId of eligibleDoctorIds) {
      const doctorSlots = await this.findDoctorAvailability(
        doctorId,
        tenantId,
        timezone,
        from,
        to,
        slotDuration,
        bufferBefore,
        bufferAfter,
        limit,
        service.requiresDevice,
      );

      availableSlots.push(...doctorSlots);
    }

    return availableSlots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()).slice(0, limit);
  }

  async getDoctorAvailability(
    doctorId: number,
    tenantId: number,
    from: Date,
    to: Date,
    slotDuration: number,
    bufferBefore: number = 0,
    bufferAfter: number = 0,
  ): Promise<AvailableSlot[]> {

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

    const workingDays = await this.workingHoursService.getWorkingDaysInRange(doctorId, from, to, timezone);

    for (const day of workingDays) {
      if (availableSlots.length >= limit) {
        break;
      }

      const workingHours = await this.workingHoursService.getWorkingHoursForDate(doctorId, day, timezone);
      if (!workingHours) {
        continue;
      }

      const searchStart = new Date(Math.max(workingHours.start.getTime(), from.getTime()));
      const searchEnd = new Date(Math.min(workingHours.end.getTime(), to.getTime()));

      if (searchStart >= searchEnd) {
        continue;
      }

      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(23, 59, 59, 999);

      const appointments = await this.appointmentRepository.findByDoctorAndTimeRange(
        doctorId,
        tenantId,
        new TimeSlot(dayStart, dayEnd),
      );

      const activeAppointments = appointments
        .filter((apt) => apt.status !== 'cancelled')
        .map((apt) => ({
          ...apt,
          bufferedStartsAt: new Date(apt.startsAt.getTime() - (apt.service?.bufferBeforeMin || 0) * 60000),
          bufferedEndsAt: new Date(apt.endsAt.getTime() + (apt.service?.bufferAfterMin || 0) * 60000),
        }))
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

      const breaks = await this.breakRepository.findByResourceAndTimeRange(
        ResourceType.DOCTOR,
        doctorId,
        tenantId,
        new TimeSlot(dayStart, dayEnd),
      );

      const gaps = this.findGapsInSchedule(
        searchStart,
        searchEnd,
        activeAppointments,
        breaks,
        totalDuration,
      );

      // Generate multiple slots within each gap
      for (const gap of gaps) {
        if (availableSlots.length >= limit) {
          break;
        }

        // Calculate how many slots fit in this gap
        const gapDuration = gap.end.getTime() - gap.start.getTime();
        const slotWithBuffersMs = totalDuration * 60000;

        let currentSlotStart = gap.start;

        while (currentSlotStart.getTime() + slotWithBuffersMs <= gap.end.getTime()) {
          if (availableSlots.length >= limit) {
            break;
          }

          const appointmentStart = new Date(currentSlotStart.getTime() + bufferBefore * 60000);
          const appointmentEnd = new Date(appointmentStart.getTime() + slotDuration * 60000);
          const slotEndWithBuffer = new Date(appointmentEnd.getTime() + bufferAfter * 60000);

          // Ensure the entire slot (including buffer after) fits within working hours
          if (slotEndWithBuffer.getTime() > searchEnd.getTime()) {
            break; // No more slots fit in this day's working hours
          }

          const deviceIds = requiresDevice ? [1] : [];

          availableSlots.push({
            doctorId,
            startsAt: appointmentStart,
            endsAt: appointmentEnd,
            deviceIds,
          });

          // Move to next slot (use slot duration, not total with buffers, to allow back-to-back appointments)
          currentSlotStart = new Date(currentSlotStart.getTime() + slotWithBuffersMs);
        }
      }
    }

    return availableSlots;
  }

  private findGapsInSchedule(
    start: Date,
    end: Date,
    appointments: any[],
    breaks: any[],
    minDuration: number,
  ): TimeSlot[] {
    const gaps: TimeSlot[] = [];
    const minDurationMs = minDuration * 60000; // Convert minutes to milliseconds

    const busyPeriods = [
      ...appointments.map((apt) => ({
        start: apt.bufferedStartsAt || apt.startsAt,
        end: apt.bufferedEndsAt || apt.endsAt,
      })),
      ...breaks.map((brk) => ({
        start: brk.startsAt,
        end: brk.endsAt,
      })),
    ].sort((a, b) => a.start.getTime() - b.start.getTime());

    let currentTime = start;

    for (const busy of busyPeriods) {

      if (busy.start.getTime() - currentTime.getTime() >= minDurationMs) {
        gaps.push(new TimeSlot(currentTime, busy.start));
      }

      if (busy.end > currentTime) {
        currentTime = busy.end;
      }
    }

    if (end.getTime() - currentTime.getTime() >= minDurationMs) {
      gaps.push(new TimeSlot(currentTime, end));
    }

    return gaps;
  }

  async validateTimeSlot(
    doctorId: number,
    tenantId: number,
    timeSlot: TimeSlot,
    bufferBefore: number = 0,
    bufferAfter: number = 0,
  ): Promise<{ isAvailable: boolean; reason?: string }> {

    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new Error('Tenant not found');
    }
    const timezone = tenant.timezone || 'UTC';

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
