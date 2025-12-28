export interface ITenantRepository {
  findById(id: number): Promise<any>;
}
