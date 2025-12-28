import { Injectable } from '@nestjs/common';
import { IPatientRepository } from '../../domain/clinic/repositories/patient.repository.interface';
import { CreatePatientParams, UpdatePatientParams } from '../../../common/interfaces';
import { ResourceNotFoundException } from '../../../common/exceptions/scheduling.exceptions';

@Injectable()
export class PatientService {
  constructor(private readonly patientRepository: IPatientRepository) {}

  async create(params: CreatePatientParams) {
    return await this.patientRepository.save({
      tenantId: params.tenantId,
      firstName: params.firstName,
      lastName: params.lastName,
      email: params.email,
      phone: params.phone,
      dateOfBirth: params.dateOfBirth,
    });
  }

  async findAll(tenantId: number) {
    return await this.patientRepository.findByTenant(tenantId);
  }

  async findById(id: number, tenantId: number) {
    const patient = await this.patientRepository.findById(id, tenantId);

    if (!patient) {
      throw new ResourceNotFoundException('Patient', id);
    }

    return patient;
  }

  async update(id: number, tenantId: number, params: UpdatePatientParams) {
    const existing = await this.findById(id, tenantId);

    return await this.patientRepository.save({
      id: existing.id,
      tenantId: existing.tenantId,
      firstName: params.firstName ?? existing.firstName,
      lastName: params.lastName ?? existing.lastName,
      email: params.email !== undefined ? params.email : existing.email,
      phone: params.phone !== undefined ? params.phone : existing.phone,
      dateOfBirth: params.dateOfBirth !== undefined ? params.dateOfBirth : existing.dateOfBirth,
    });
  }

  async delete(id: number, tenantId: number) {
    await this.patientRepository.delete(id, tenantId);
  }
}
