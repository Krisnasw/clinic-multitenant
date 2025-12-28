export interface IServiceRepository {
  findById(id: number, tenantId: number): Promise<any>;
  findByIdWithDoctors(id: number, tenantId: number): Promise<any>;
  findByTenant(tenantId: number): Promise<any[]>;
  findByDoctor(doctorId: number, tenantId: number): Promise<any[]>;
  findActiveServices(tenantId: number): Promise<any[]>;
  findDoctorsByService(serviceId: number, tenantId: number): Promise<any[]>;
}
