import { NotFoundException } from '@nestjs/common';
import { IspboxService } from '../ispbox/ispbox.service';
import { BotPaymentsService } from './bot-payments.service';

describe('BotPaymentsService', () => {
  it('normalizes the CPF and returns only the customer fields needed by the bot', async () => {
    const buscarClientePorCpf = jest.fn().mockResolvedValue({
      id: 123,
      nome: 'Cliente',
      cpf: '12345678901',
      email: 'cliente@example.com',
    });
    const ispbox = {
      buscarClientePorCpf,
    } as unknown as IspboxService;
    const service = new BotPaymentsService(ispbox);

    await expect(
      service.buscarClientePorCpf('123.456.789-01'),
    ).resolves.toEqual({
      id: '123',
      nome: 'Cliente',
    });
    expect(buscarClientePorCpf).toHaveBeenCalledWith('12345678901');
  });

  it('does not request payment data for a service outside the customer', async () => {
    const gerarQrcodePagamento = jest.fn();
    const ispbox = {
      listarServicos: jest.fn().mockResolvedValue([{ id: 'service-1' }]),
      gerarQrcodePagamento,
    } as unknown as IspboxService;
    const service = new BotPaymentsService(ispbox);

    await expect(
      service.gerarQrcodePix('customer-1', 'other-service', 'charge-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(gerarQrcodePagamento).not.toHaveBeenCalled();
  });

  it('allows PIX generation when the charge status explicitly says unpaid', async () => {
    const gerarQrcodePagamento = jest
      .fn()
      .mockResolvedValue({ payload: 'pix-payload' });
    const ispbox = {
      listarServicos: jest.fn().mockResolvedValue([{ id: 'service-1' }]),
      listarCobrancas: jest
        .fn()
        .mockResolvedValue([{ id: 'charge-1', status: 'Não foi pago' }]),
      gerarQrcodePagamento,
    } as unknown as IspboxService;
    const service = new BotPaymentsService(ispbox);

    await expect(
      service.gerarQrcodePix('customer-1', 'service-1', 'charge-1'),
    ).resolves.toEqual({ payload: 'pix-payload' });
    expect(gerarQrcodePagamento).toHaveBeenCalledWith(
      'customer-1',
      'service-1',
      'charge-1',
      'PIX',
    );
  });
});
