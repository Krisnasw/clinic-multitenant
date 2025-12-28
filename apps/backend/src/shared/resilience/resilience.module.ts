import { Module } from '@nestjs/common';
import { ResilienceModule as NestResilienceModule } from 'nestjs-resilience';

@Module({
  imports: [
    NestResilienceModule.forRoot({}),
  ],
  exports: [NestResilienceModule],
})
export class ResilienceModule {}
