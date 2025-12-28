import { TimeSlot } from '../value-objects/time-slot';
import { IAppointmentRepository } from '../repositories/appointment.repository.interface';
import { IBreakRepository, ResourceType } from '../repositories/break.repository.interface';
import { ConflictResult } from '../../../../common/interfaces';

export class ConflictDetectionService {
  constructor(
    private readonly appointmentRepository: IAppointmentRepository,
    private readonly breakRepository: IBreakRepository,
  ) {}

  async checkConflicts(
    tenantId: number,
    doctorId: number,
    roomId: number,
    deviceIds: number[],
    timeSlot: TimeSlot,
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    const doctorConflict = await this.checkDoctorConflict(
      tenantId,
      doctorId,
      timeSlot,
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
    excludeAppointmentId?: number,
  ): Promise<ConflictResult> {
    const appointments = await this.appointmentRepository.findByDoctorAndTimeRange(
      doctorId,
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
        conflictType: 'doctor',
        conflictingAppointmentId: conflicting.id,
        message: 'Doctor is not available at this time',
      };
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

    if (doctorBreaks.some((brk) => this.overlaps(brk.startsAt, brk.endsAt, timeSlot))) {
      return {
        hasConflict: true,
        conflictType: 'break',
        message: 'Doctor has a break during this time',
      };
    }

    const roomBreaks = await this.breakRepository.findByResourceAndTimeRange(
      ResourceType.ROOM,
      roomId,
      tenantId,
      timeSlot,
    );

    if (roomBreaks.some((brk) => this.overlaps(brk.startsAt, brk.endsAt, timeSlot))) {
      return {
        hasConflict: true,
        conflictType: 'break',
        message: 'Room has a break during this time',
      };
    }

    for (const deviceId of deviceIds) {
      const deviceBreaks = await this.breakRepository.findByResourceAndTimeRange(
        ResourceType.DEVICE,
        deviceId,
        tenantId,
        timeSlot,
      );

      if (deviceBreaks.some((brk) => this.overlaps(brk.startsAt, brk.endsAt, timeSlot))) {
        return {
          hasConflict: true,
          conflictType: 'break',
          message: 'Device has a break during this time',
        };
      }
    }

    return { hasConflict: false };
  }

  private overlaps(start: Date, end: Date, timeSlot: TimeSlot): boolean {
    return start < timeSlot.end && end > timeSlot.start;
  }
}
