import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import type { Request } from 'express';
import { resolveApiRoot } from '../../common/paths/api-paths';
import {
  IMAGE_UPLOAD_HINT,
  isAllowedImageUpload,
} from '../../common/uploads/image-upload.util';
import { JwtAdminGuard, type JwtAdminPayload } from '../../common/guards/jwt-admin.guard';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { AnunciosEntradaService } from '../anuncios-entrada/anuncios-entrada.service';
import { IndicacoesService } from '../indicacoes/indicacoes.service';
import { ReferralLeadStatus } from '@prisma/client';
import { PromocoesService } from '../promocoes/promocoes.service';
import { InvoiceReminderService } from '../push/invoice-reminder.service';
import { PushQueueService } from '../push/push-queue.service';
import { PushService } from '../push/push.service';
import { ConnectionMonitorService } from '../push/connection-monitor.service';
import { AdminAuthService } from './admin-auth.service';

const uploadsRoot = join(resolveApiRoot(), 'uploads', 'promotions');
const popupAdsUploadsRoot = join(resolveApiRoot(), 'uploads', 'popup-ads');
mkdirSync(uploadsRoot, { recursive: true });
mkdirSync(popupAdsUploadsRoot, { recursive: true });

@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminAuth: AdminAuthService,
    private readonly notificacoes: NotificacoesService,
    private readonly promocoes: PromocoesService,
    private readonly anunciosEntrada: AnunciosEntradaService,
    private readonly indicacoes: IndicacoesService,
    private readonly push: PushService,
    private readonly invoiceReminders: InvoiceReminderService,
    private readonly pushQueue: PushQueueService,
    private readonly connectionMonitor: ConnectionMonitorService,
  ) {}

  @Post('auth/login')
  login(@Body() body: { email?: string; password?: string }) {
    const email = body.email ?? '';
    const password = body.password ?? '';
    return this.adminAuth.login(email, password);
  }

  @Get('me')
  @UseGuards(JwtAdminGuard)
  me(@Req() req: Request & { admin: JwtAdminPayload }) {
    return { admin: req.admin };
  }

  // ——— Notificações ———
  @Get('notificacoes')
  @UseGuards(JwtAdminGuard)
  listarNotificacoes() {
    return this.notificacoes.listarAdmin();
  }

  @Post('notificacoes')
  @UseGuards(JwtAdminGuard)
  criarNotificacao(
    @Body()
    body: {
      kind?: string;
      title?: string;
      body?: string;
      imageUrl?: string;
      deepLink?: string;
      forEveryone?: boolean;
      clienteIds?: string[];
      publishNow?: boolean;
      expiresAt?: string | null;
    },
  ) {
    return this.notificacoes.criarAdmin({
      kind: body.kind ?? 'geral',
      title: body.title ?? '',
      body: body.body ?? '',
      imageUrl: body.imageUrl,
      deepLink: body.deepLink,
      forEveryone: body.forEveryone,
      clienteIds: body.clienteIds,
      publishNow: body.publishNow,
      expiresAt: body.expiresAt,
    });
  }

  @Patch('notificacoes/:id')
  @UseGuards(JwtAdminGuard)
  atualizarNotificacao(
    @Param('id') id: string,
    @Body()
    body: {
      kind?: string;
      title?: string;
      body?: string;
      imageUrl?: string | null;
      deepLink?: string | null;
      forEveryone?: boolean;
      publishNow?: boolean;
      expiresAt?: string | null;
    },
  ) {
    return this.notificacoes.atualizarAdmin(id, body);
  }

  @Delete('notificacoes/:id')
  @UseGuards(JwtAdminGuard)
  removerNotificacao(@Param('id') id: string) {
    return this.notificacoes.removerAdmin(id);
  }

  @Get('push/stats')
  @UseGuards(JwtAdminGuard)
  pushStats() {
    return this.push.getStats();
  }

  @Get('conexoes/status')
  @UseGuards(JwtAdminGuard)
  connectionStatus() {
    return this.connectionMonitor.listarResumo();
  }

  /** Dispara agora o job de lembretes de vencimento (D-2, D-1, hoje, D+1 atraso). */
  @Post('push/run-invoice-reminders')
  @UseGuards(JwtAdminGuard)
  runInvoiceReminders() {
    return this.invoiceReminders.runDaily();
  }

  /** Processa agora a fila de push (avisos gerais e lembretes enfileirados). */
  @Post('push/process-queue')
  @UseGuards(JwtAdminGuard)
  processPushQueue() {
    return this.pushQueue.processPending();
  }

  /** Teste de push (Expo) — opcionalmente só um clienteIspboxId. */
  @Post('push/test')
  @UseGuards(JwtAdminGuard)
  testarPush(
    @Body()
    body: {
      title?: string;
      body?: string;
      clienteIspboxId?: string;
    },
  ) {
    return this.push.sendTest({
      title: body.title?.trim() || 'Teste ZCnet',
      body: body.body?.trim() || 'Push de teste do painel admin.',
      clienteIspboxId: body.clienteIspboxId?.trim() || undefined,
    });
  }

  // ——— Promoções ———
  @Get('promocoes')
  @UseGuards(JwtAdminGuard)
  listarPromocoes() {
    return this.promocoes.listarAdmin();
  }

  @Post('promocoes')
  @UseGuards(JwtAdminGuard)
  async criarPromocao(
    @Body()
    body: {
      title?: string;
      subtitle?: string;
      linkUrl?: string;
      sortOrder?: number;
      active?: boolean;
      publishNow?: boolean;
      expiresAt?: string | null;
      imagePath?: string;
    },
  ) {
    if (!body.imagePath?.trim()) {
      throw new BadRequestException(
        'Selecione uma imagem do banner antes de salvar.',
      );
    }
    const promo = await this.promocoes.criarAdmin({
      title: body.title ?? 'Promoção',
      subtitle: body.subtitle,
      imagePath: body.imagePath,
      linkUrl: body.linkUrl,
      sortOrder: body.sortOrder,
      active: body.active,
      publishNow: body.publishNow,
      expiresAt: body.expiresAt,
    });

    const publicar = body.publishNow !== false && body.active !== false;
    if (publicar) {
      await this.publicarPromocaoComPush(promo, body.expiresAt ?? null);
    }

    return promo;
  }

  @Post('promocoes/upload')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadsRoot,
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase() || '.jpg';
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: 8 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!isAllowedImageUpload(file)) {
          cb(new Error(IMAGE_UPLOAD_HINT), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadImagemPromocao(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Nenhuma imagem foi enviada.');
    }
    const imagePath = `promotions/${file.filename}`;
    return { imagePath, filename: file.filename };
  }

  @Patch('promocoes/:id')
  @UseGuards(JwtAdminGuard)
  async atualizarPromocao(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      subtitle?: string | null;
      linkUrl?: string | null;
      sortOrder?: number;
      active?: boolean;
      publishNow?: boolean;
      expiresAt?: string | null;
      imagePath?: string;
    },
  ) {
    const promo = await this.promocoes.atualizarAdmin(id, body);
    const publicar =
      body.publishNow === true && (body.active !== false && promo.active);
    if (publicar) {
      await this.publicarPromocaoComPush(promo, body.expiresAt ?? null);
    }
    return promo;
  }

  /** Cria aviso geral + push (mesma mensagem) ao publicar banner na home. */
  private async publicarPromocaoComPush(
    promo: {
      title: string;
      subtitle: string | null;
      imagePath: string;
    },
    expiresAt: string | null,
  ): Promise<void> {
    const rel = promo.imagePath.replace(/^\/+/, '').replace(/^uploads\//, '');
    await this.notificacoes.criarAdmin({
      kind: 'promo',
      title: promo.title,
      body:
        promo.subtitle?.trim() ||
        'Nova promoção disponível. Confira na home do app.',
      imageUrl: `/uploads/${rel}`,
      forEveryone: true,
      publishNow: true,
      expiresAt,
    });
  }

  @Delete('promocoes/:id')
  @UseGuards(JwtAdminGuard)
  removerPromocao(@Param('id') id: string) {
    return this.promocoes.removerAdmin(id);
  }

  // ——— Anúncio ao abrir o app ———
  @Get('anuncios-entrada')
  @UseGuards(JwtAdminGuard)
  listarAnunciosEntrada() {
    return this.anunciosEntrada.listarAdmin();
  }

  @Post('anuncios-entrada')
  @UseGuards(JwtAdminGuard)
  async criarAnuncioEntrada(
    @Body()
    body: {
      title?: string;
      message?: string;
      imagePath?: string | null;
      linkUrl?: string | null;
      sortOrder?: number;
      active?: boolean;
      publishNow?: boolean;
      expiresAt?: string | null;
    },
  ) {
    if (!body.message?.trim()) {
      throw new BadRequestException('Informe a mensagem do anúncio.');
    }
    const ad = await this.anunciosEntrada.criarAdmin({
      title: body.title ?? 'Anúncio',
      message: body.message ?? '',
      imagePath: body.imagePath,
      linkUrl: body.linkUrl,
      sortOrder: body.sortOrder,
      active: body.active,
      publishNow: body.publishNow,
      expiresAt: body.expiresAt,
    });

    const publicar = body.publishNow !== false && body.active !== false;
    if (publicar) {
      await this.publicarAnuncioEntradaComPush(ad, body.expiresAt ?? null);
    }

    return ad;
  }

  @Post('anuncios-entrada/upload')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: popupAdsUploadsRoot,
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase() || '.jpg';
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: 8 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!isAllowedImageUpload(file)) {
          cb(new Error(IMAGE_UPLOAD_HINT), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadImagemAnuncioEntrada(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Nenhuma imagem foi enviada.');
    }
    const imagePath = `popup-ads/${file.filename}`;
    return { imagePath, filename: file.filename };
  }

  @Patch('anuncios-entrada/:id')
  @UseGuards(JwtAdminGuard)
  async atualizarAnuncioEntrada(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      message?: string;
      imagePath?: string | null;
      linkUrl?: string | null;
      sortOrder?: number;
      active?: boolean;
      publishNow?: boolean;
      expiresAt?: string | null;
    },
  ) {
    const ad = await this.anunciosEntrada.atualizarAdmin(id, body);
    const publicar =
      body.publishNow === true && (body.active !== false && ad.active);
    if (publicar) {
      await this.publicarAnuncioEntradaComPush(ad, body.expiresAt ?? null);
    }
    return ad;
  }

  /** Aviso geral + push ao publicar anúncio popup (além do modal ao abrir o app). */
  private async publicarAnuncioEntradaComPush(
    ad: {
      title: string;
      message: string;
      imagePath: string | null;
      linkUrl: string | null;
    },
    expiresAt: string | null,
  ): Promise<void> {
    const imageUrl = ad.imagePath
      ? `/uploads/${ad.imagePath.replace(/^\/+/, '').replace(/^uploads\//, '')}`
      : null;
    await this.notificacoes.criarAdmin({
      kind: 'general',
      title: ad.title,
      body:
        ad.message.trim().slice(0, 500) ||
        'Novo comunicado da Zcnet. Abra o app para ver.',
      imageUrl,
      deepLink: ad.linkUrl?.trim() || null,
      forEveryone: true,
      publishNow: true,
      expiresAt,
    });
  }

  @Delete('anuncios-entrada/:id')
  @UseGuards(JwtAdminGuard)
  removerAnuncioEntrada(@Param('id') id: string) {
    return this.anunciosEntrada.removerAdmin(id);
  }

  // ——— Indique e ganhe ———
  @Get('indicacoes')
  @UseGuards(JwtAdminGuard)
  listarIndicacoes(
    @Query('status') status?: ReferralLeadStatus,
    @Query('q') q?: string,
  ) {
    return this.indicacoes.listarAdmin({ status, q });
  }

  @Patch('indicacoes/:id')
  @UseGuards(JwtAdminGuard)
  atualizarIndicacao(
    @Param('id') id: string,
    @Body()
    body: { status?: ReferralLeadStatus; adminNote?: string | null },
  ) {
    return this.indicacoes.atualizarStatusAdmin(id, body);
  }
}
