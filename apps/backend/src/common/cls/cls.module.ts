import { Module } from '@nestjs/common';
import { ClsModule as NestClsModule } from 'nestjs-cls';
import { randomUUID } from 'crypto';

@Module({
  imports: [
    NestClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req: any) => req.headers['x-request-id'] || randomUUID(),
        setup: (cls, req) => {
          cls.set('tenantId', req.headers['x-tenant-id']);
          cls.set('requestId', cls.getId());
        },
      },
    }),
  ],
})
export class ClsModule {}
