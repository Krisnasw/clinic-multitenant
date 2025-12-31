import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiResponseInterceptor } from './common/interceptors';
import { ResponseMessage } from './common/decorators';
import { Public } from './common/decorators/public.decorator';

@Controller()
@Public()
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
