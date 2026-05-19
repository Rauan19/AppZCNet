# Banco PostgreSQL — notificações, push e lembretes

ORM: **Prisma** (`apps/api/prisma/schema.prisma`).

## Diagrama (relacionamentos)

```
┌─────────────────┐       ┌──────────────────────────┐
│  push_devices   │       │      notifications       │
├─────────────────┤       ├──────────────────────────┤
│ id (PK)         │       │ id (PK)                  │
│ cliente_ispbox│       │ kind (enum)              │
│ expo_push_token │     │ title, body              │
│ platform        │       │ image_url, deep_link     │
└─────────────────┘       │ for_everyone             │
                          │ published_at, expires_at │
                          └───────────┬──────────────┘
                                      │
              ┌───────────────────────┼───────────────────────┐
              │                       │                       │
              ▼                       ▼                       ▼
┌─────────────────────────┐ ┌─────────────────────┐  (futuro: push log)
│ notification_targets    │ │ notification_reads  │
├─────────────────────────┤ ├─────────────────────┤
│ notification_id (FK)    │ │ notification_id (FK)│
│ cliente_ispbox_id       │ │ cliente_ispbox_id   │
│ UNIQUE(notif, cliente)  │ │ read_at             │
└─────────────────────────┘ └─────────────────────┘

┌─────────────────────┐
│   scheduled_pushes  │
├─────────────────────┤
│ cliente_ispbox_id   │
│ kind, payload(json) │
│ run_at, sent_at     │
│ status (enum)       │
└─────────────────────┘
```

## Tabelas

| Tabela | Função |
|--------|--------|
| **push_devices** | Um registro por aparelho: `expo_push_token` + `cliente_ispbox_id` (o `sub` do JWT). Unique `(cliente, token)` evita duplicata. |
| **notifications** | Conteúdo do aviso na central do app (título, texto, imagem, deep link). `for_everyone`: broadcast ou segmentado. |
| **notification_targets** | Se `for_everyone = false`: um row por cliente que deve ver o aviso. |
| **notification_reads** | Marca lido/não lido por cliente (`read_at` null = não lido). |
| **scheduled_pushes** | Fila para lembretes (ex.: vencimento); worker marca `SENT` / `FAILED` e preenche `sent_at` / `last_error`. |

## Enums Prisma

- **NotificationKind:** `PROMOTION`, `MAINTENANCE`, `PAYMENT_REMINDER`, `GENERAL`
- **ScheduledPushStatus:** `PENDING`, `SENT`, `CANCELLED`, `FAILED`

## Comandos

Na pasta `apps/api` (com Postgres rodando e `DATABASE_URL` no `.env`):

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init_notifications
```

Só gerar client sem migrar (sem DB): `npm run prisma:generate`.

## NestJS

`PrismaModule` é **global**; injete `PrismaService` em qualquer service para usar `this.prisma.notification.findMany(...)`, etc.

Próximo passo de produto: trocar o stub `listarNotificacoes` por queries nessas tabelas + rotas admin para criar campanhas + job que consome `scheduled_pushes` e chama a API Expo Push.
