import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtModule } from '@nestjs/jwt';
import type { SignOptions } from 'jsonwebtoken';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import { resolveApiRoot } from './common/paths/api-paths';
import { AppController } from './app.controller';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';
import { ClienteModule } from './modules/cliente/cliente.module';
import { BotPaymentsModule } from './modules/bot-payments/bot-payments.module';
import { BillingReminderModule } from './modules/push/billing-reminder.module';
import { IspboxModule } from './modules/ispbox/ispbox.module';
import { PrismaModule } from './prisma/prisma.module';

/** Sempre `apps/api/.env`, mesmo com `npm run api` na raiz do monorepo (cwd ≠ pasta da API). */
const apiEnvFiles = [
  join(__dirname, '..', '.env'),
  join(process.cwd(), 'apps', 'api', '.env'),
  join(process.cwd(), '.env'),
];

const apiRoot = resolveApiRoot();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: apiEnvFiles,
    }),
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>('JWT_SECRET') ||
          'troque-JWT_SECRET-no-env-em-producao',
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN') ||
            '90d') as SignOptions['expiresIn'],
        },
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    ServeStaticModule.forRoot({
      rootPath: join(apiRoot, 'uploads'),
      serveRoot: '/uploads',
    }),
    ServeStaticModule.forRoot({
      rootPath: join(apiRoot, 'public', 'admin'),
      serveRoot: '/painel',
    }),
    IspboxModule,
    AuthModule,
    AdminModule,
    ClienteModule,
    BotPaymentsModule,
    BillingReminderModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
