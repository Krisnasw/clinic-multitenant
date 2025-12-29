import { Body, Controller, Post, HttpStatus, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity } from '@nestjs/swagger';
import { TenantId } from '../../../common/decorators';
import { Public } from '../../../common/decorators/public.decorator';
import { ApiResponseInterceptor } from '../../../common/interceptors';
import { AuthService } from '../../../core/application/services/auth.service';
import { LoginDto } from '../../../common/dtos/auth/login.dto';
import { RegisterDto } from '../../../common/dtos/auth/register.dto';
import { RefreshTokenDto } from '../../../common/dtos/auth/refresh-token.dto';

@ApiTags('Authentication')
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new patient' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Patient registered successfully',
  })
  async register(
    @TenantId() tenantId: number,
    @Body() dto: RegisterDto,
  ) {
    return await this.authService.register(tenantId, {
      email: dto.email,
      password: dto.password,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      dateOfBirth: dto.dateOfBirth,
    });
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Login as a patient' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Login successful',
  })
  async login(
    @TenantId() tenantId: number,
    @Body() dto: LoginDto,
  ) {
    return await this.authService.login(tenantId, dto.email, dto.password);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token refreshed successfully',
  })
  async refresh(@Body() dto: RefreshTokenDto) {
    return await this.authService.refreshToken(dto.refreshToken);
  }
}
