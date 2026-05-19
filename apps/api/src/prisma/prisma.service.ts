import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private connected = false;

  get isReady(): boolean {
    return this.connected;
  }

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL?.trim()) {
      this.logger.warn(
        'DATABASE_URL não definida — notificações/promoções/admin desativados até configurar o Postgres.',
      );
      return;
    }
    try {
      await this.$connect();
      this.connected = true;
      this.logger.log('PostgreSQL conectado (Prisma).');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Falha ao conectar no Postgres: ${msg}. Suba o Docker: npm run docker:up (em apps/api).`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.$disconnect();
    }
  }
}
