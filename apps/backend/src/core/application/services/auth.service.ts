import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import { ConfigService } from '../../../infrastructure/config/config.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private generateTokens(patientId: number, email: string, tenantId: number) {
    const payload = { sub: patientId, email, tenantId };
    
    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.jwt.secret,
      expiresIn: '15m', // Short-lived access token
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.jwt.refreshSecret,
      expiresIn: '7d', // Long-lived refresh token
    });

    return { accessToken, refreshToken };
  }

  async register(
    tenantId: number,
    data: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      dateOfBirth?: string;
    },
  ) {

    const existing = await this.prisma.patient.findFirst({
      where: {
        tenantId,
        email: data.email,
      },
    });

    if (existing) {
      throw new UnauthorizedException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    const patient = await this.prisma.patient.create({
      data: {
        tenantId,
        email: data.email,
        password: hashedPassword,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      },
    });

    const { accessToken, refreshToken } = this.generateTokens(
      patient.id,
      patient.email!,
      patient.tenantId,
    );

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      patient: {
        id: patient.id,
        email: patient.email,
        firstName: patient.firstName,
        lastName: patient.lastName,
        tenantId: patient.tenantId,
      },
    };
  }

  async login(tenantId: number, email: string, password: string) {

    const patient = await this.prisma.patient.findFirst({
      where: {
        tenantId,
        email,
      },
    });

    if (!patient || !patient.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, patient.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { accessToken, refreshToken } = this.generateTokens(
      patient.id,
      patient.email!,
      patient.tenantId,
    );

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      patient: {
        id: patient.id,
        email: patient.email,
        firstName: patient.firstName,
        lastName: patient.lastName,
        tenantId: patient.tenantId,
      },
    };
  }

  async refreshToken(oldRefreshToken: string) {
    try {

      const payload = this.jwtService.verify(oldRefreshToken, {
        secret: this.configService.jwt.refreshSecret,
      });

      const patient = await this.prisma.patient.findFirst({
        where: {
          id: payload.sub,
          tenantId: payload.tenantId,
        },
      });

      if (!patient) {
        throw new UnauthorizedException('Patient not found');
      }

      const { accessToken, refreshToken } = this.generateTokens(
        patient.id,
        patient.email!,
        patient.tenantId,
      );

      return {
        access_token: accessToken,
        refresh_token: refreshToken,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async validatePatient(patientId: number, tenantId: number) {
    const patient = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        tenantId,
      },
    });

    if (!patient) {
      return null;
    }

    return {
      id: patient.id,
      email: patient.email,
      firstName: patient.firstName,
      lastName: patient.lastName,
      tenantId: patient.tenantId,
    };
  }
}