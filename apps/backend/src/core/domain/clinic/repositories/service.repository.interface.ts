export interface IServiceRepository {
  findById(id: number, tenantId: number): Promise<any>;
  findByTenant(tenantId: number): Promise<any[]>;
  findByDoctor(doctorId: number, tenantId: number): Promise<any[]>;
}
