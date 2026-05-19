import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export type JwtClientePayload = {
  sub: string;
  nome: string;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const raw = req.headers.authorization;
    if (!raw?.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    const token = raw.slice(7).trim();
    try {
      const payload = this.jwt.verify<JwtClientePayload>(token);
      if (!payload?.sub) {
        throw new UnauthorizedException();
      }
      (req as Request & { user: JwtClientePayload }).user = payload;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
