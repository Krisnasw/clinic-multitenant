import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './infrastructure/persistence/prisma/prisma.module';
import { SharedModule } from './shared/shared.module';
import { HttpModule } from './infrastructure/http/http.module';
import { ClsModule } from './common/cls/cls.module';

@Module({
  imports: [
    ClsModule,
    PrismaModule,
    SharedModule,
    HttpModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
