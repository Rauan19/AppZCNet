# AppZCNet

App do cliente ZCnet (Expo) + API NestJS (painel admin, push, faturas ISPBOX).

---

# Zcnet — app do cliente + API

Monorepo com **Expo (React Native)** e **NestJS**.

## Referência de design (opcional na raiz)

| Caminho | Uso |
|---------|-----|
| `zcnet_digital_experience/DESIGN.md` | Tokens de cor, tipografia, espaçamentos |
| `login_zcnet/code.html` | Layout de login (HTML/Tailwind → espelhar em RN) |

## Scripts na raiz

```bash
npm install
npm run mobile
npm run api
```

Ou em cada app: `cd apps/mobile` / `cd apps/api`.

## API (`apps/api`)

1. Copie `apps/api/.env.example` para `apps/api/.env` e preencha `ISPBOX_*` e **`JWT_SECRET`** (string longa e aleatória em produção).
2. `npm run start:dev` — `GET /health`, `GET /ready`, **`POST /auth/login`** (retorna `accessToken`), **`GET /cliente/faturas`** e **`GET /cliente/notificacoes`** (header `Authorization: Bearer <accessToken>`).

- **`GET /cliente/faturas`**: só faturas **em aberto** (mesma regra do bot). Resposta inclui `faturaDestaque` (a próxima), `faturas` (todas pendentes), `totalPendentes` e `nomePlano`.
- **`GET /cliente/notificacoes`**: por enquanto retorno vazio (`itens: []`, `naoLidas: 0`) — preparado para avisos criados pela equipe (promoções, manutenção, etc.).

Segredos da ISPBOX **nunca** vão no app Expo.

## Mobile (`apps/mobile`)

- Tema em `src/theme/tokens.ts` (alinhado ao `DESIGN.md`).
- Crie `apps/mobile/.env` com `EXPO_PUBLIC_API_URL=...` e **reinicie o Expo** após alterar.

### Expo: `Cannot find module './utils/env'` (@expo/cli)

Costuma ser **`@expo/cli` duplicado/corrompido** dentro de `apps/mobile/node_modules/expo/node_modules`. Na raiz do repo:

```bash
npm run mobile:reinstall
```

Ou apague manualmente `apps/mobile/node_modules` (e, se existir, a pasta `apps/mobile/node_modules/expo/node_modules`) e rode `npm install` na raiz. O `package.json` da raiz já força **`overrides`** do `@expo/cli` para `54.0.24`.

Se ainda falhar, teste **Node.js 20 LTS** (algumas versões novas do Node + npm às vezes expõem bugs estranhos em ferramentas).

### “Network request failed” no login

1. **Celular físico:** não use `localhost` — use o **IP do PC** na mesma Wi‑Fi, ex. `http://192.168.0.12:3000` (`ipconfig` no Windows).
2. **Emulador Android:** use `http://10.0.2.2:3000` (é o “localhost” do seu PC visto pelo emulador).
3. **API:** deve escutar em `0.0.0.0` (já é o padrão no `main.ts`). Confira firewall liberando a porta **3000**.
4. **HTTP:** o `app.json` do mobile tem `usesCleartextTraffic` (Android) e rede local no iOS; se ainda falhar no **Expo Go**, teste `npx expo run:android` (build de desenvolvimento) para aplicar 100% as configs nativas.

## Próximos passos sugeridos

- `POST /auth/login` (CPF + PIN) emitindo JWT + refresh.
- Telas: login, faturas, PIX (consumindo a API que encapsula a ISPBOX).
- Push (Expo) + persistência quando definirem banco ou KV.
