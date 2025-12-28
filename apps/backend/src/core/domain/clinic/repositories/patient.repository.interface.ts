export interface IPatientRepository {
  findById(id: number, tenantId: number): Promise<any>;
  findByTenant(tenantId: number): Promise<any[]>;
  save(patient: any): Promise<any>;
  delete(id: number, tenantId: number): Promise<void>;
}
