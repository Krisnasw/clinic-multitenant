import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { TimeSlot } from '../../../../core/domain/scheduling/value-objects/time-slot';
import { IAppointmentRepository } from '../../../../core/domain/scheduling/repositories/appointment.repository.interface';

@Injectable()
export class AppointmentRepository implements IAppointmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(appointment: any) {
    if (appointment.id) {
      await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          status: appointment.status,
          notes: appointment.notes,
          appointment_devices: {
            deleteMany: {},
            create: appointment.deviceIds.map((deviceId: number) => ({
              device_id: deviceId,
            })),
          },
        },
      });

      return await this.findById(appointment.id, appointment.tenantId);
    } else {
      return await this.prisma.appointment.create({
        data: {
          tenantId: appointment.tenantId,
          doctorId: appointment.doctorId,
          patientId: appointment.patientId,
          serviceId: appointment.serviceId,
          roomId: appointment.roomId,
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
          status: appointment.status,
          notes: appointment.notes,
          appointment_devices: {
            create: appointment.deviceIds?.map((deviceId: number) => ({
              device_id: deviceId,
            })) || [],
          },
        },
        include: { appointment_devices: { include: { devices: true } } },
      });
    }
  }

  async findById(id: number, tenantId: number) {
    return await this.prisma.appointment.findFirst({
      where: { id, tenantId },
      include: { appointment_devices: { include: { devices: true } } },
    });
  }

  async findByDoctorAndTimeRange(
    doctorId: number,
    tenantId: number,
    timeSlot: TimeSlot,
  ) {
    return await this.prisma.appointment.findMany({
      where: {
        tenantId,
        doctorId,
        startsAt: { lt: timeSlot.end },
        endsAt: { gt: timeSlot.start },
      },
      include: { appointment_devices: { include: { devices: true } } },
    });
  }

  async findByRoomAndTimeRange(
    roomId: number,
    tenantId: number,
    timeSlot: TimeSlot,
  ) {
    return await this.prisma.appointment.findMany({
      where: {
        tenantId,
        roomId,
        startsAt: { lt: timeSlot.end },
        endsAt: { gt: timeSlot.start },
      },
      include: { appointment_devices: { include: { devices: true } } },
    });
  }

  async findByDeviceAndTimeRange(
    deviceId: number,
    tenantId: number,
    timeSlot: TimeSlot,
  ) {
    return await this.prisma.appointment.findMany({
      where: {
        tenantId,
        appointment_devices: {
          some: { device_id: deviceId },
        },
        startsAt: { lt: timeSlot.end },
        endsAt: { gt: timeSlot.start },
      },
      include: { appointment_devices: { include: { devices: true } } },
    });
  }

  async findByDoctorSchedule(
    doctorId: number,
    tenantId: number,
    from: Date,
    to: Date,
  ) {
    return await this.prisma.appointment.findMany({
      where: {
        tenantId,
        doctorId,
        startsAt: { gte: from, lte: to },
      },
      include: { appointment_devices: { include: { devices: true } } },
      orderBy: { startsAt: 'asc' },
    });
  }

  async delete(id: number, tenantId: number) {
    await this.prisma.appointment.delete({
      where: { id, tenantId },
    });
  }
}
