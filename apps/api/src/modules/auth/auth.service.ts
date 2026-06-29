import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { montarEnderecoCliente } from './cliente-endereco.util';
import { IspboxService } from '../ispbox/ispbox.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly ispbox: IspboxService,
    private readonly jwt: JwtService,
  ) {}

  /** Login do app: apenas CPF cadastrado na operadora. */
  async login(cpf: string) {
    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      throw new BadRequestException('Informe um CPF com 11 dígitos.');
    }

    let cliente: Awaited<ReturnType<IspboxService['buscarClientePorCpf']>>;
    try {
      cliente = await this.ispbox.buscarClientePorCpf(digits);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Falha no login ao consultar CPF ${digits.slice(0, 3)}***${digits.slice(-2)}: ${message}`,
      );
      throw new ServiceUnavailableException(message);
    }

    if (!cliente) {
      throw new UnauthorizedException('CPF não encontrado.');
    }

    const id = cliente.id;
    const clienteId =
      typeof id === 'string' || typeof id === 'number' ? String(id) : null;
    if (!clienteId) {
      throw new BadRequestException('Resposta da operadora incompleta.');
    }

    const nome =
      (typeof cliente.nome === 'string' && cliente.nome) ||
      (typeof cliente.razaoSocial === 'string' && cliente.razaoSocial) ||
      'Cliente';

    const accessToken = await this.jwt.signAsync({
      sub: clienteId,
      nome,
    });

    const endereco = montarEnderecoCliente(cliente);

    return {
      clienteId,
      nome,
      accessToken,
      ...(endereco ? { endereco } : {}),
    };
  }
}
