# Build Android (sem abrir o site do Expo)

Quase tudo já está no repositório. Depois do **primeiro** setup, você só roda comandos no terminal.

## O que já está no código

| Item | Arquivo |
|------|---------|
| URL da API em produção | `eas.json` → `EXPO_PUBLIC_API_URL` |
| Pacote Android | `app.json` → `android.package` |
| Firebase (token push) | `google-services.json` + `android.googleServicesFile` |
| Permissão de notificação | `app.json` → `POST_NOTIFICATIONS` |
| Plugin push | `expo-notifications` em `app.json` |
| Project ID Expo | `app.json` → `extra.eas.projectId` |

## O que você NÃO precisa fazer de novo

- Subir `google-services.json` no painel Expo (já vai no build pelo `app.json`).
- Colar URL da API no site (está no `eas.json`).
- Reconfigurar FCM no Expo **se** já subiu a chave de serviço Firebase uma vez (fica salva na conta `rauh2020`).

## Comandos (só terminal)

Na raiz do monorepo:

```bash
npm run mobile:build:android
```

Ou, dentro de `apps/mobile`:

```bash
npm run build:android
```

Na primeira vez na máquina:

```bash
npx eas login
```

## Fluxo resumido

1. Instalar APK do link que o EAS imprime no terminal.
2. Abrir o app → login com CPF → **Conta** → **Ativar notificações**.
3. No painel admin → aba **Push** → enviar teste.

## Se push Android parar em máquina nova

Só precisa **uma vez** na conta Expo (CLI ou site):

- Credencial **FCM V1** (JSON da conta de serviço Firebase), **não** é o `google-services.json`.

```bash
cd apps/mobile
npx eas credentials
```

Escolha Android → Push Notifications → FCM V1 → envie o JSON do Firebase.

## API (servidor)

Push e lembretes de fatura rodam na API. No `.env` da API, `PUSH_ENABLED` vazio = ligado.

Deploy típico:

```bash
cd apps/api
npx prisma db push
npm run build
pm2 restart zcnet-api
```
