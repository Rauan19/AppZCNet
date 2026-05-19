import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export type JwtAdminPayload = {
  sub: string;
  email: string;
  role: 'admin';
};

@Injectable()
export class JwtAdminGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const raw = req.headers.authorization;
    if (!raw?.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    const token = raw.slice(7).trim();
    try {
      const payload = this.jwt.verify<JwtAdminPayload>(token);
      if (!payload?.sub || payload.role !== 'admin') {
        throw new UnauthorizedException();
      }
      (req as Request & { admin: JwtAdminPayload }).admin = payload;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
