import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const e = err as { code?: string; message?: string };
    if (e?.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ message: 'Imagem muito grande (máximo 8 MB).' });
      return;
    }
    if (typeof e?.message === 'string' && /jpg|png|imagem|image|8 mb/i.test(e.message)) {
      res.status(400).json({ message: e.message });
      return;
    }
    next(err);
  });
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);
  console.log(`API escutando em http://${host}:${port} (use o IP da máquina no celular)`);
}
bootstrap();
