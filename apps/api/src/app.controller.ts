import {
  Controller,
  Get,
  ServiceUnavailableException,
} from '@nestjs/common';
import { IspboxService } from './modules/ispbox/ispbox.service';

@Controller()
export class AppController {
  constructor(private readonly ispbox: IspboxService) {}

  @Get()
  root() {
    return {
      service: 'zcnet-api',
      health: '/health',
      ready: '/ready',
      login: 'POST /auth/login',
      cliente: {
        faturas: 'GET /cliente/faturas',
        notificacoes: 'GET /cliente/notificacoes',
        perfil: 'GET /cliente/perfil',
        relatorios: {
          acessos: 'GET /cliente/relatorios/acessos',
          franquiaDados: 'GET /cliente/relatorios/franquia-dados',
          graficoBanda: 'GET /cliente/relatorios/grafico-banda',
        },
        internetStatus: 'GET /cliente/internet/status',
        movelConsumo: 'GET /cliente/movel/consumo',
      },
      ispboxRotas: 'Ver apps/api/src/modules/ispbox/postman-v2.routes.ts',
    };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  /** Confere se as credenciais ISPBOX obtêm token (não expõe o token). */
  @Get('ready')
  async ready() {
    try {
      await this.ispbox.getAccessToken();
      return { status: 'ok', ispbox: 'authenticated' };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new ServiceUnavailableException({
        status: 'degraded',
        ispbox: 'unreachable',
        message,
      });
    }
  }
}
