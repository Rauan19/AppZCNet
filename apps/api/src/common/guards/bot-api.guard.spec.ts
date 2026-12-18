import {
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ExecutionContext } from '@nestjs/common';
import { BotApiGuard } from './bot-api.guard';

function createContext(authorization?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: authorization ? { authorization } : {},
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('BotApiGuard', () => {
  it('accepts only the configured bearer token', () => {
    const guard = new BotApiGuard(
      new ConfigService({ BOT_API_TOKEN: 'bot-secret' }),
    );

    expect(guard.canActivate(createContext('Bearer bot-secret'))).toBe(true);
    expect(() =>
      guard.canActivate(createContext('Bearer wrong-secret')),
    ).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(createContext())).toThrow(
      UnauthorizedException,
    );
  });

  it('fails explicitly when the API token is not configured', () => {
    const guard = new BotApiGuard(new ConfigService({}));

    expect(() => guard.canActivate(createContext('Bearer bot-secret'))).toThrow(
      InternalServerErrorException,
    );
  });
});
