import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verifyPassword } from '../../common/crypto/password.util';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException(
        'Banco indisponível. Execute: cd apps/api && npm run docker:up && npm run prisma:migrate && npm run prisma:seed',
      );
    }
    const norm = email.trim().toLowerCase();
    const admin = await this.prisma.adminUser.findUnique({
      where: { email: norm },
    });
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: admin.id,
      email: admin.email,
      role: 'admin',
    });

    return {
      accessToken,
      admin: { id: admin.id, email: admin.email, name: admin.name },
    };
  }
}
