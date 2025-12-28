import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const tenantId = request.headers['x-tenant-id'];

    if (!tenantId) {
      throw new UnauthorizedException('X-Tenant-Id header is required');
    }

    const parsedTenantId = parseInt(tenantId, 10);
    if (isNaN(parsedTenantId) || parsedTenantId <= 0) {
      throw new BadRequestException('Invalid X-Tenant-Id header');
    }

    request.tenantId = parsedTenantId;

    return true;
  }
}
