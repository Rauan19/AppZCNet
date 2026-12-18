import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { BotApiGuard } from '../../common/guards/bot-api.guard';
import { BotPaymentsService } from './bot-payments.service';

@Controller('bot/pagamentos')
@UseGuards(BotApiGuard)
export class BotPaymentsController {
  constructor(private readonly payments: BotPaymentsService) {}

  @Post('clientes/buscar')
  buscarCliente(@Body() body: { cpf?: unknown }) {
    return this.payments.buscarClientePorCpf(body?.cpf);
  }

  @Get('clientes/:clienteId/servicos')
  listarServicos(@Param('clienteId') clienteId: string) {
    return this.payments.listarServicos(clienteId);
  }

  @Get('clientes/:clienteId/servicos/:servicoId/cobrancas')
  listarCobrancas(
    @Param('clienteId') clienteId: string,
    @Param('servicoId') servicoId: string,
  ) {
    return this.payments.listarCobrancas(clienteId, servicoId);
  }

  @Get('clientes/:clienteId/servicos/:servicoId/formas-pagamento')
  listarFormasPagamento(
    @Param('clienteId') clienteId: string,
    @Param('servicoId') servicoId: string,
  ) {
    return this.payments.listarFormasPagamento(clienteId, servicoId);
  }

  @Post('clientes/:clienteId/servicos/:servicoId/cobrancas/:cobrancaId/pix')
  gerarQrcodePix(
    @Param('clienteId') clienteId: string,
    @Param('servicoId') servicoId: string,
    @Param('cobrancaId') cobrancaId: string,
  ) {
    return this.payments.gerarQrcodePix(clienteId, servicoId, cobrancaId);
  }

  @Get('clientes/:clienteId/servicos/:servicoId/cobrancas/:cobrancaId/boleto')
  gerarPdfBoleto(
    @Param('clienteId') clienteId: string,
    @Param('servicoId') servicoId: string,
    @Param('cobrancaId') cobrancaId: string,
  ) {
    return this.payments.gerarPdfBoleto(clienteId, servicoId, cobrancaId);
  }
}
