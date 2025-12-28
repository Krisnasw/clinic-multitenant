import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiResponseInterceptor } from './common/interceptors';
import { ResponseMessage } from './common/decorators';

@Controller()
@UseInterceptors(ApiResponseInterceptor)
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ResponseMessage('Welcome to the Clinic Scheduling API')
  getHello(): { message: string } {
    return this.appService.getHello();
  }

  @Get('health')
  @ResponseMessage('Health check successful')
  getHealth(): { status: string } {
    return { status: 'ok' };
  }
}
