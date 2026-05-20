import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard, type JwtClientePayload } from '../../common/guards/jwt-auth.guard';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { AnunciosEntradaService } from '../anuncios-entrada/anuncios-entrada.service';
import { IndicacoesService } from '../indicacoes/indicacoes.service';
import { PromocoesService } from '../promocoes/promocoes.service';
import { PushService } from '../push/push.service';
import { ClienteService } from './cliente.service';

@Controller('cliente')
export class ClienteController {
  constructor(
    private readonly cliente: ClienteService,
    private readonly notificacoesSvc: NotificacoesService,
    private readonly promocoesSvc: PromocoesService,
    private readonly anunciosEntradaSvc: AnunciosEntradaService,
    private readonly indicacoesSvc: IndicacoesService,
    private readonly push: PushService,
  ) {}

  @Get('faturas')
  @UseGuards(JwtAuthGuard)
  faturas(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.listarFaturasResumo(req.user.sub);
  }

  @Get('notificacoes')
  @UseGuards(JwtAuthGuard)
  notificacoes(@Req() req: Request & { user: JwtClientePayload }) {
    return this.notificacoesSvc.listarParaCliente(req.user.sub);
  }

  @Post('push/register')
  @UseGuards(JwtAuthGuard)
  registrarPush(
    @Req() req: Request & { user: JwtClientePayload },
    @Body() body: { expoPushToken?: string; platform?: string },
  ) {
    const token = body.expoPushToken ?? '';
    const platform = body.platform ?? 'unknown';
    return this.push.registerDevice(req.user.sub, token, platform);
  }

  @Patch('notificacoes/:id/lida')
  @UseGuards(JwtAuthGuard)
  marcarNotificacaoLida(
    @Req() req: Request & { user: JwtClientePayload },
    @Param('id') id: string,
  ) {
    return this.notificacoesSvc.marcarComoLida(req.user.sub, id);
  }

  @Get('promocoes')
  @UseGuards(JwtAuthGuard)
  promocoes() {
    return this.promocoesSvc.listarParaCliente();
  }

  @Get('anuncio-entrada')
  @UseGuards(JwtAuthGuard)
  anunciosEntrada() {
    return this.anunciosEntradaSvc.listarParaCliente();
  }

  @Get('indicacoes')
  @UseGuards(JwtAuthGuard)
  minhasIndicacoes(@Req() req: Request & { user: JwtClientePayload }) {
    return this.indicacoesSvc.listarMinhasParaCliente(req.user.sub);
  }

  @Post('indicacoes')
  @UseGuards(JwtAuthGuard)
  criarIndicacao(
    @Req() req: Request & { user: JwtClientePayload },
    @Body()
    body: {
      indicatedName?: string;
      indicatedCpf?: string;
      indicatedPhone?: string | null;
      note?: string | null;
      campaignTag?: string | null;
    },
  ) {
    return this.indicacoesSvc.criarParaCliente(
      req.user.sub,
      req.user.nome ?? 'Cliente',
      body,
    );
  }

  @Get('perfil')
  @UseGuards(JwtAuthGuard)
  perfil(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.perfil(req.user.sub);
  }

  @Get('relatorios/acessos')
  @UseGuards(JwtAuthGuard)
  relatorioAcessos(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.relatorioAcessos(req.user.sub);
  }

  @Get('relatorios/franquia-dados')
  @UseGuards(JwtAuthGuard)
  relatorioFranquiaDados(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.relatorioFranquiaDados(req.user.sub);
  }

  @Get('relatorios/grafico-banda')
  @UseGuards(JwtAuthGuard)
  relatorioGraficoBanda(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.relatorioGraficoBanda(req.user.sub);
  }

  @Get('internet/status')
  @UseGuards(JwtAuthGuard)
  internetStatus(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.statusInternet(req.user.sub);
  }

  @Get('movel/consumo')
  @UseGuards(JwtAuthGuard)
  movelConsumo(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.consumoMovel(req.user.sub);
  }

  @Get('pagamento/formas')
  @UseGuards(JwtAuthGuard)
  formasPagamento(@Req() req: Request & { user: JwtClientePayload }) {
    return this.cliente.formasPagamento(req.user.sub);
  }

  @Get('cobrancas/:cobrancaId/detalhe')
  @UseGuards(JwtAuthGuard)
  detalheCobranca(
    @Req() req: Request & { user: JwtClientePayload },
    @Param('cobrancaId') cobrancaId: string,
  ) {
    return this.cliente.detalheCobrancaIspbox(req.user.sub, cobrancaId);
  }

  @Post('cobrancas/:cobrancaId/pagamento/qrcode')
  @UseGuards(JwtAuthGuard)
  qrcodePagamento(
    @Req() req: Request & { user: JwtClientePayload },
    @Param('cobrancaId') cobrancaId: string,
    @Query('tipo') tipo?: 'PIX' | 'PICPAY' | 'PIX_COBRANCA_HIBRIDA',
  ) {
    return this.cliente.gerarQrcodePagamento(req.user.sub, cobrancaId, tipo);
  }

  @Get('cobrancas/:cobrancaId/pagamento/pdf')
  @UseGuards(JwtAuthGuard)
  pdfBoleto(
    @Req() req: Request & { user: JwtClientePayload },
    @Param('cobrancaId') cobrancaId: string,
  ) {
    return this.cliente.pdfBoleto(req.user.sub, cobrancaId);
  }
}
