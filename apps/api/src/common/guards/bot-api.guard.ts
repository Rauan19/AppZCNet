import {
  CanActivate,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

@Injectable()
export class BotApiGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: Parameters<CanActivate['canActivate']>[0]): boolean {
    const expectedToken = this.config.get<string>('BOT_API_TOKEN')?.trim();
    if (!expectedToken) {
      throw new InternalServerErrorException(
        'BOT_API_TOKEN não está configurado na API.',
      );
    }

    const request = context.switchToHttp().getRequest<Request>();
    const authorization = request.headers.authorization;
    const match =
      typeof authorization === 'string'
        ? /^Bearer ([^\s]+)$/i.exec(authorization)
        : null;
    if (!match) {
      throw new UnauthorizedException('Credencial do bot inválida.');
    }

    const expected = Buffer.from(expectedToken);
    const provided = Buffer.from(match[1]);
    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    ) {
      throw new UnauthorizedException('Credencial do bot inválida.');
    }

    return true;
  }
}
