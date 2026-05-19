# Painel admin + PostgreSQL

## Subir o banco (Docker)

Na pasta `apps/api`:

```bash
npm run docker:up
```

Credenciais padrão (compose): usuário `zcnet`, senha `zcnet_dev`, banco `zcnet_cliente`.

No `.env`:

```env
DATABASE_URL=postgresql://zcnet:zcnet_dev@localhost:5432/zcnet_cliente?schema=public
PUBLIC_API_URL=http://SEU_IP:3000
JWT_SECRET=um-segredo-longo-aqui
```

## Migração e admin inicial

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Login do painel (padrão do seed):

- E-mail: `admin@zcnet.local`
- Senha: `admin123`

## Painel web

Com a API rodando (`npm run api` na raiz ou `npm run start:dev` em `apps/api`):

**http://localhost:3000/painel**

- Aba **Notificações**: avisos que aparecem no app (Avisos + badge do sino).
- Aba **Promoções**: banners do carrossel da home (upload de imagem).

## API (resumo)

| Quem | Rota |
|------|------|
| Admin | `POST /admin/auth/login` |
| Admin | `GET/POST/PATCH/DELETE /admin/notificacoes` |
| Admin | `GET/POST/PATCH/DELETE /admin/promocoes` |
| Admin | `POST /admin/promocoes/upload` (multipart `file`) |
| Cliente | `GET /cliente/notificacoes` |
| Cliente | `PATCH /cliente/notificacoes/:id/lida` |
| Cliente | `GET /cliente/promocoes` |
| Público | `GET /uploads/promotions/...` (imagens) |

Push automático (lembretes de fatura) usa as tabelas `push_devices` e `scheduled_pushes` — worker ainda pode ser ligado depois.
