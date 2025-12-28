import { Module } from '@nestjs/common';
import { AppointmentsController } from './controllers/appointments.controller';
import { DoctorsController } from './controllers/doctors.controller';
import { PatientsController } from './controllers/patients.controller';
import { PrismaModule } from '../persistence/prisma/prisma.module';
import { AppointmentApplicationService } from '../../core/application/services/appointment.service';
import { DoctorService } from '../../core/application/services/doctor.service';
import { PatientService } from '../../core/application/services/patient.service';
import { AppointmentRepository } from '../persistence/prisma/repositories/appointment.repository';
import { DoctorRepository } from '../persistence/prisma/repositories/doctor.repository';
import { PatientRepository } from '../persistence/prisma/repositories/patient.repository';
import { ConflictDetectionService } from '../../core/domain/scheduling/services/conflict-detection.service';
import { BreakRepository } from '../persistence/prisma/repositories/break.repository';

const APPOINTMENT_REPOSITORY = 'IAppointmentRepository';
const BREAK_REPOSITORY = 'IBreakRepository';
const DOCTOR_REPOSITORY = 'IDoctorRepository';
const PATIENT_REPOSITORY = 'IPatientRepository';

@Module({
  imports: [PrismaModule],
  controllers: [
    AppointmentsController,
    DoctorsController,
    PatientsController,
  ],
  providers: [
    {
      provide: APPOINTMENT_REPOSITORY,
      useClass: AppointmentRepository,
    },
    {
      provide: BREAK_REPOSITORY,
      useClass: BreakRepository,
    },
    {
      provide: DOCTOR_REPOSITORY,
      useClass: DoctorRepository,
    },
    {
      provide: PATIENT_REPOSITORY,
      useClass: PatientRepository,
    },
    {
      provide: ConflictDetectionService,
      useFactory: (appointmentRepo, breakRepo) => {
        return new ConflictDetectionService(appointmentRepo, breakRepo);
      },
      inject: [APPOINTMENT_REPOSITORY, BREAK_REPOSITORY],
    },
    {
      provide: AppointmentApplicationService,
      useFactory: (appointmentRepo, conflictService) => {
        return new AppointmentApplicationService(appointmentRepo, conflictService);
      },
      inject: [APPOINTMENT_REPOSITORY, ConflictDetectionService],
    },
    {
      provide: DoctorService,
      useFactory: (doctorRepo) => {
        return new DoctorService(doctorRepo);
      },
      inject: [DOCTOR_REPOSITORY],
    },
    {
      provide: PatientService,
      useFactory: (patientRepo) => {
        return new PatientService(patientRepo);
      },
      inject: [PATIENT_REPOSITORY],
    },
  ],
})
export class HttpModule {}
