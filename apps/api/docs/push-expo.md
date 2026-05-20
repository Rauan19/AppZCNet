# Push com Expo (sem Firebase no projeto)

O envio usa o **Expo Push Service** (`expo-server-sdk` na API). Não é necessário projeto Firebase no código.

## Fluxo

1. App (`expo-notifications`) pede permissão e obtém `ExponentPushToken[...]`.
2. Após login: `POST /cliente/push/register` com JWT do cliente.
3. Admin publica **aviso**, **promoção (home)** ou **anúncio de entrada (popup)** → API grava em `notifications` (quando aplicável) e dispara push para tokens em `push_devices`.

## Lembretes automáticos de vencimento

Job diário às **9h (America/Sao_Paulo)** para clientes com aparelho registrado em `push_devices` e fatura pendente na ISPBOX:

| Quando | Push |
|--------|------|
| 2 dias antes do vencimento | “Fatura vence em 2 dias…” |
| 1 dia antes (amanhã) | “Amanhã vence sua fatura…” |
| No dia do vencimento | “Vence hoje…” |
| 1 dia após vencer (ainda em aberto) | “Não deixe sua rede bloquear…” |

Cada combinação **cobrança + tipo** só dispara **uma vez** (registro em `scheduled_pushes`).

**Fluxo do lembrete automático:**
1. Cria notificação in-app **só para aquele cliente** (`forEveryone: false` + `notification_targets`).
2. Enfileira push na fila com o **mesmo título e corpo** da notificação.
3. Worker (a cada minuto) envia o push e abre **Faturas** ao tocar.

**Aviso manual do painel (geral):**
1. Admin cria/publica o aviso (`forEveryone: true`).
2. Push vai para a **fila** (`notification_push`) — não trava a requisição HTTP.
3. Worker envia para todos os aparelhos registrados, com a mensagem do aviso criado.

**Testar manualmente (admin):** `POST /admin/push/run-invoice-reminders` com JWT do painel.

## Variáveis (opcional)

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `PUSH_ENABLED` | `true` | `false` desliga envio (útil em dev local). |
| `INVOICE_REMINDER_ENABLED` | `true` | `false` desliga o job de lembretes de fatura. |

## Testar

### 0. Projeto Expo (obrigatório para token)

O `projectId` em `app.json` precisa existir na conta Expo:

```bash
cd apps/mobile
npx expo login
npx eas init
```

Isso substitui `extra.eas.projectId` por um ID real.

### 1. App no celular físico

- **Android:** push remoto **não funciona no Expo Go** (SDK 53+). Use development build: `eas build --profile development --platform android`.
- **iOS:** no Expo Go o token pode registrar, mas push na barra é limitado; build EAS é o ideal.
- Permita notificações quando o app pedir (após login aparece um aviso no Android; em **Conta** use **Ativar notificações** se negou antes).
- **Android 13+:** o app cria o canal de notificação antes de pedir permissão (obrigatório para o diálogo aparecer).
- Faça login → aba **Conta** → veja status e toque em **Registrar notificações novamente**.
- Push em **simulador** não funciona.
- Reinicie o Metro pela raiz: `npm run mobile:clear` (não `expo start` na pasta errada).

### 2. Teste pela API (admin)

```http
POST /admin/push/test
Authorization: Bearer <token_admin>
Content-Type: application/json

{
  "title": "Teste",
  "body": "Olá do painel",
  "clienteIspboxId": "12345"
}
```

Sem `clienteIspboxId`, envia para **todos** os aparelhos registrados.

### 3. Teste ao publicar aviso

Crie um aviso no painel `/painel` com “publicar agora”. Quem tiver token registrado recebe push + vê o aviso em **Avisos**.

## Build de produção

- **Expo Go**: push limitado; prefira development build (`eas build`) para testes sérios.
- **iOS**: conta Apple Developer (você já tem).
- **Android na loja**: o EAS pode pedir credenciais FCM no painel Expo (configuração no Expo, não no código deste repo).

`extra.eas.projectId` está em `apps/mobile/app.json`. Ao criar projeto no EAS, alinhe o mesmo `projectId` se usar `eas init`.
