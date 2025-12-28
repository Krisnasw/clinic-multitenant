import { Injectable } from '@nestjs/common';
import { IDoctorRepository } from '../../domain/clinic/repositories/doctor.repository.interface';
import { CreateDoctorParams, UpdateDoctorParams } from '../../../common/interfaces';
import { ResourceNotFoundException } from '../../../common/exceptions/scheduling.exceptions';

@Injectable()
export class DoctorService {
  constructor(private readonly doctorRepository: IDoctorRepository) {}

  async create(params: CreateDoctorParams) {
    try {
      return await this.doctorRepository.save({
        tenantId: params.tenantId,
        firstName: params.firstName,
        lastName: params.lastName,
        email: params.email,
        specialization: params.specialization,
        isActive: params.isActive ?? true,
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new Error(`Doctor with email ${params.email} already exists`);
      }
      throw error;
    }
  }

  async findAll(tenantId: number) {
    return await this.doctorRepository.findByTenant(tenantId);
  }

  async findById(id: number, tenantId: number) {
    const doctor = await this.doctorRepository.findById(id, tenantId);

    if (!doctor) {
      throw new ResourceNotFoundException('Doctor', id);
    }

    return doctor;
  }

  async update(id: number, tenantId: number, params: UpdateDoctorParams) {
    const existing = await this.findById(id, tenantId);

    try {
      return await this.doctorRepository.save({
        id: existing.id,
        tenantId: existing.tenantId,
        firstName: params.firstName ?? existing.firstName,
        lastName: params.lastName ?? existing.lastName,
        email: params.email ?? existing.email,
        specialization: params.specialization !== undefined ? params.specialization : existing.specialization,
        isActive: params.isActive !== undefined ? params.isActive : existing.isActive,
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        throw new Error(`Doctor with email ${params.email ?? existing.email} already exists`);
      }
      throw error;
    }
  }

  async delete(id: number, tenantId: number) {
    const doctor = await this.findById(id, tenantId);

    return await this.doctorRepository.save({
      ...doctor,
      isActive: false,
    });
  }

  async getSchedule(id: number, tenantId: number, from: Date, to: Date) {
    const doctor = await this.findById(id, tenantId);

    return await this.doctorRepository.getSchedule(doctor.id, tenantId, from, to);
  }
}
