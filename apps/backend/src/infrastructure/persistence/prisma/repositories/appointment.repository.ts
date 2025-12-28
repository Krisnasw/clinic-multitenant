import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { TimeSlot } from '../../../../core/domain/scheduling/value-objects/time-slot';
import { IAppointmentRepository } from '../../../../core/domain/scheduling/repositories/appointment.repository.interface';

@Injectable()
export class AppointmentRepository implements IAppointmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(appointment: any) {
    return await this.prisma.$transaction(async (tx) => {
      if (appointment.id) {
        await tx.appointment.update({
          where: { id: appointment.id },
          data: {
            status: appointment.status,
            notes: appointment.notes,
            appointment_devices: {
              deleteMany: {},
              create: appointment.deviceIds?.map((deviceId: number) => ({
                device_id: deviceId,
              })) || [],
            },
          },
        });

        return await tx.appointment.findFirst({
          where: { id: appointment.id, tenantId: appointment.tenantId },
          include: {
            doctor: true,
            patient: true,
            service: true,
            room: true,
            appointment_devices: {
              include: {
                devices: true,
              },
            },
          },
        });
      } else {
        // Create appointment with devices in a transaction
        const created = await tx.appointment.create({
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
          include: {
            doctor: true,
            patient: true,
            service: true,
            room: true,
            appointment_devices: {
              include: {
                devices: true,
              },
            },
          },
        });

        // Create device conflict entries if devices are used
        if (appointment.deviceIds && appointment.deviceIds.length > 0) {
          await tx.appointment_device_conflicts.createMany({
            data: appointment.deviceIds.map((deviceId: number) => ({
              appointment_id: created.id,
              device_id: deviceId,
              starts_at: appointment.startsAt,
              ends_at: appointment.endsAt,
            })),
          });
        }

        return created;
      }
    });
  }

  async findById(id: number, tenantId: number) {
    return await this.prisma.appointment.findFirst({
      where: { id, tenantId },
      include: {
        doctor: true,
        patient: true,
        service: true,
        room: true,
        appointment_devices: {
          include: {
            devices: true,
          },
        },
      },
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
      include: {
        doctor: true,
        patient: true,
        service: true,
        room: true,
        appointment_devices: {
          include: {
            devices: true,
          },
        },
      },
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
      include: {
        doctor: true,
        patient: true,
        service: true,
        room: true,
        appointment_devices: {
          include: {
            devices: true,
          },
        },
      },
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
      include: {
        doctor: true,
        patient: true,
        service: true,
        room: true,
        appointment_devices: {
          include: {
            devices: true,
          },
        },
      },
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
      include: {
        doctor: true,
        patient: true,
        service: true,
        room: true,
        appointment_devices: {
          include: {
            devices: true,
          },
        },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async delete(id: number, tenantId: number) {
    await this.prisma.$transaction(async (tx) => {
      // Delete device conflicts first
      await tx.appointment_device_conflicts.deleteMany({
        where: { appointment_id: id },
      });

      // Delete appointment devices
      await tx.appointment_devices.deleteMany({
        where: { appointment_id: id },
      });

      // Delete the appointment
      const result = await tx.appointment.deleteMany({
        where: { id, tenantId },
      });

      if (result.count === 0) {
        throw new Error('Appointment not found');
      }
    });
  }
}
