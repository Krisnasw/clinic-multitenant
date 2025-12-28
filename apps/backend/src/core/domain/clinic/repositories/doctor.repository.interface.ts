export interface IDoctorRepository {
  findById(id: number, tenantId: number): Promise<any>;
  findByTenant(tenantId: number): Promise<any[]>;
  findActiveByTenant(tenantId: number): Promise<any[]>;
  save(doctor: any): Promise<any>;
  delete(id: number, tenantId: number): Promise<void>;
  getSchedule(id: number, tenantId: number, from: Date, to: Date): Promise<any>;
}
