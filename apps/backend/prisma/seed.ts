import { Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const logger = new Logger('SEED')

  logger.log('Start seeding...');

  logger.log('Creating tenants...');
  const tenant1 = await prisma.tenant.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: 'Clinic Berlin',
      timezone: 'Europe/Berlin',
    },
  });

  const tenant2 = await prisma.tenant.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      name: 'Clinic Munich',
      timezone: 'Europe/Berlin',
    },
  });

  logger.log('Tenants created:', { tenant1: tenant1.name, tenant2: tenant2.name });

  logger.log('Creating doctors for Clinic Berlin...');
  const doctor1 = await prisma.doctor.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenantId: tenant1.id,
      firstName: 'Anna',
      lastName: 'Schmidt',
      email: 'anna.schmidt@clinic-berlin.de',
      specialization: 'General Practice',
      isActive: true,
    },
  });

  const doctor2 = await prisma.doctor.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenantId: tenant1.id,
      firstName: 'Michael',
      lastName: 'Weber',
      email: 'michael.weber@clinic-berlin.de',
      specialization: 'Cardiology',
      isActive: true,
    },
  });

  const doctor3 = await prisma.doctor.upsert({
    where: { id: 3 },
    update: {},
    create: {
      id: 3,
      tenantId: tenant1.id,
      firstName: 'Sarah',
      lastName: 'Müller',
      email: 'sarah.mueller@clinic-berlin.de',
      specialization: 'Pediatrics',
      isActive: true,
    },
  });

  logger.log('Doctors created for Clinic Berlin');

  logger.log('Creating doctors for Clinic Munich...');
  const doctor4 = await prisma.doctor.upsert({
    where: { id: 4 },
    update: {},
    create: {
      id: 4,
      tenantId: tenant2.id,
      firstName: 'Thomas',
      lastName: 'Fischer',
      email: 'thomas.fischer@clinic-munich.de',
      specialization: 'Orthopedics',
      isActive: true,
    },
  });

  const doctor5 = await prisma.doctor.upsert({
    where: { id: 5 },
    update: {},
    create: {
      id: 5,
      tenantId: tenant2.id,
      firstName: 'Julia',
      lastName: 'Becker',
      email: 'julia.becker@clinic-munich.de',
      specialization: 'Dermatology',
      isActive: true,
    },
  });

  const doctor6 = await prisma.doctor.upsert({
    where: { id: 6 },
    update: {},
    create: {
      id: 6,
      tenantId: tenant2.id,
      firstName: 'Martin',
      lastName: 'Hoffmann',
      email: 'martin.hoffmann@clinic-munich.de',
      specialization: 'General Practice',
      isActive: true,
    },
  });

  logger.log('Doctors created for Clinic Munich');

  logger.log('Creating rooms...');
  const room1 = await prisma.room.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenantId: tenant1.id,
      name: 'Examination Room 1',
      roomNumber: '101',
      isActive: true,
    },
  });

  const room2 = await prisma.room.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenantId: tenant1.id,
      name: 'Examination Room 2',
      roomNumber: '102',
      isActive: true,
    },
  });

  const room3 = await prisma.room.upsert({
    where: { id: 3 },
    update: {},
    create: {
      id: 3,
      tenantId: tenant2.id,
      name: 'Examination Room 1',
      roomNumber: '201',
      isActive: true,
    },
  });

  logger.log('Rooms created');

  logger.log('Creating devices...');
  const device1 = await prisma.device.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenantId: tenant1.id,
      name: 'ECG Machine',
      deviceType: 'diagnostic',
      isActive: true,
    },
  });

  const device2 = await prisma.device.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenantId: tenant1.id,
      name: 'Ultrasound Machine',
      deviceType: 'diagnostic',
      isActive: true,
    },
  });

  logger.log('Devices created');

  logger.log('Creating services...');
  const service1 = await prisma.service.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenantId: tenant1.id,
      name: 'General Consultation',
      description: 'Standard medical consultation',
      durationMin: 30,
      bufferBeforeMin: 5,
      bufferAfterMin: 10,
      requiresRoom: true,
      requiresDevice: false,
      isActive: true,
    },
  });

  const service2 = await prisma.service.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenantId: tenant1.id,
      name: 'ECG Examination',
      description: 'Electrocardiogram examination',
      durationMin: 20,
      bufferBeforeMin: 5,
      bufferAfterMin: 5,
      requiresRoom: true,
      requiresDevice: true,
      isActive: true,
    },
  });

  const service3 = await prisma.service.upsert({
    where: { id: 3 },
    update: {},
    create: {
      id: 3,
      tenantId: tenant2.id,
      name: 'General Consultation',
      description: 'Standard medical consultation',
      durationMin: 30,
      bufferBeforeMin: 5,
      bufferAfterMin: 10,
      requiresRoom: true,
      requiresDevice: false,
      isActive: true,
    },
  });

  logger.log('Services created');

  logger.log('Creating service-doctor relationships...');
  // Service 1 (General Consultation) - All doctors can perform
  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service1.id,
        doctor_id: doctor1.id,
      },
    },
    update: {},
    create: {
      service_id: service1.id,
      doctor_id: doctor1.id,
    },
  });

  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service1.id,
        doctor_id: doctor2.id,
      },
    },
    update: {},
    create: {
      service_id: service1.id,
      doctor_id: doctor2.id,
    },
  });

  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service1.id,
        doctor_id: doctor3.id,
      },
    },
    update: {},
    create: {
      service_id: service1.id,
      doctor_id: doctor3.id,
    },
  });

  // Service 2 (ECG Examination) - Only cardiologist
  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service2.id,
        doctor_id: doctor2.id,
      },
    },
    update: {},
    create: {
      service_id: service2.id,
      doctor_id: doctor2.id,
    },
  });

  // Service 3 (General Consultation for Clinic Munich)
  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service3.id,
        doctor_id: doctor4.id,
      },
    },
    update: {},
    create: {
      service_id: service3.id,
      doctor_id: doctor4.id,
    },
  });

  await prisma.service_doctors.upsert({
    where: {
      service_id_doctor_id: {
        service_id: service3.id,
        doctor_id: doctor6.id,
      },
    },
    update: {},
    create: {
      service_id: service3.id,
      doctor_id: doctor6.id,
    },
  });

  logger.log('Service-doctor relationships created');

  logger.log('Creating service-device relationships...');
  // Service 2 (ECG) requires ECG device
  await prisma.service_devices.upsert({
    where: {
      service_id_device_type: {
        service_id: service2.id,
        device_type: 'diagnostic',
      },
    },
    update: {},
    create: {
      service_id: service2.id,
      device_type: 'diagnostic',
    },
  });

  logger.log('Service-device relationships created');

  logger.log('Creating patients...');
  // Generate random passwords for seed patients
  const randomPassword1 = Math.random().toString(36).slice(-12);
  const randomPassword2 = Math.random().toString(36).slice(-12);
  const hashedPassword1 = await bcrypt.hash(randomPassword1, 10);
  const hashedPassword2 = await bcrypt.hash(randomPassword2, 10);
  
  const patient1 = await prisma.patient.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenantId: tenant1.id,
      firstName: 'Max',
      lastName: 'Mustermann',
      email: 'max.mustermann@example.com',
      password: hashedPassword1,
      phone: '+49 30 12345678',
      dateOfBirth: new Date('1985-05-15'),
    },
  });

  const patient2 = await prisma.patient.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenantId: tenant1.id,
      firstName: 'Erika',
      lastName: 'Musterfrau',
      email: 'erika.musterfrau@example.com',
      password: hashedPassword2,
      phone: '+49 30 87654321',
      dateOfBirth: new Date('1990-08-20'),
    },
  });

  logger.log('Patients created with random passwords');
  logger.log(`Patient 1 (max.mustermann@example.com): ${randomPassword1}`);
  logger.log(`Patient 2 (erika.musterfrau@example.com): ${randomPassword2}`);

  logger.log('Creating working hours...');

  for (let weekday = 1; weekday <= 5; weekday++) {
    await prisma.workingHours.upsert({
      where: {
        doctorId_weekday: {
          doctorId: doctor1.id,
          weekday,
        },
      },
      update: {},
      create: {
        tenantId: tenant1.id,
        doctorId: doctor1.id,
        weekday,
        startTime: new Date('1970-01-01T09:00:00Z'),
        endTime: new Date('1970-01-01T17:00:00Z'),
        isActive: true,
      },
    });
  }

  for (let weekday = 1; weekday <= 5; weekday++) {
    await prisma.workingHours.upsert({
      where: {
        doctorId_weekday: {
          doctorId: doctor2.id,
          weekday,
        },
      },
      update: {},
      create: {
        tenantId: tenant1.id,
        doctorId: doctor2.id,
        weekday,
        startTime: new Date('1970-01-01T08:00:00Z'),
        endTime: new Date('1970-01-01T16:00:00Z'),
        isActive: true,
      },
    });
  }

  logger.log('Working hours created');

  logger.log('');
  logger.log('Seeding completed successfully!');
  logger.log('');
  logger.log('Summary:');
  logger.log('- 2 Tenants');
  logger.log('- 6 Doctors (3 per tenant)');
  logger.log('- 3 Rooms');
  logger.log('- 2 Devices');
  logger.log('- 3 Services');
  logger.log('- 6 Service-Doctor relationships');
  logger.log('- 1 Service-Device relationship');
  logger.log('- 2 Patients');
  logger.log('- Working hours for 2 doctors');
}

main()
  .catch((e) => {
    console.error('Error during seeding:');
    console.error(e);
    // eslint-disable-next-line no-process-exit
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
