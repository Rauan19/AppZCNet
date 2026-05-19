# Postman ISPBOX — URL pronta + Header + Body (igual documentação / collection)

**Token rápido no terminal:** na **raiz** use `npm run ispbox:token` ou `npm run api:ispbox-token` (mesmo comando); em `apps/api` use `npm run ispbox:token`. Imprime o **JWT inteiro** numa linha (copiar no Postman). Só resumo: `npm run ispbox:token -- --preview` (funciona na raiz e em `apps/api`).

**Host da collection oficial:** `https://zcnet.ispbox.com.br`  
Se o teu `.env` usar outro host (`ISPBOX_BASE_URL`), troca **só** o domínio nas URLs abaixo.

**No Postman (variáveis, igual export):** use `{{baseUrl}}` sem barra no final, ex.: `https://zcnet.ispbox.com.br` — aí a coluna “Postman” é a mesma rota da documentação.

---

## Legenda rápida

| | |
|--|--|
| **URL (cole no Postman)** | Endereço completo já montado. |
| **Postman (doc)** | Mesma URL com variáveis da collection. |
| **Query** | Aba *Params* (ou `?` na URL). |
| **Headers** | Aba *Headers*. |
| **Body** | Aba *Body* — só no passo 1. |

---

## Passo 1 — Obter access token

| | |
|--|--|
| **Método** | `POST` |
| **URL (cole no Postman)** | `https://zcnet.ispbox.com.br/api/v2/auth/token/ispbox` |
| **Postman (doc)** | `{{baseUrl}}/api/v2/auth/token/{{requestId}}` com `requestId` = `ispbox` |
| **Query** | *(nenhuma)* |
| **Headers** | `X-Request-ID` = `ispbox` |
| | `Content-Type` = `application/x-www-form-urlencoded` |
| **Body** | `x-www-form-urlencoded`: `client_id`, `client_secret`, `grant_type` = `client_credentials`, `scope` = linha inteira de `ISPBOX_DEFAULT_SCOPE` em `src/modules/ispbox/ispbox.constants.ts` |

---

## Passo 2 — Listar serviços do cliente

| | |
|--|--|
| **Método** | `GET` |
| **URL (exemplo cliente 105)** | `https://zcnet.ispbox.com.br/api/v2/clientes/105/servicos` |
| **Postman (doc)** | `{{baseUrl}}/api/v2/clientes/{{clientesId}}/servicos` |
| **Query (opcional, doc)** | `tipoServico` = `INTERNET` → URL fica: `https://zcnet.ispbox.com.br/api/v2/clientes/105/servicos?tipoServico=INTERNET` |
| **Headers** | `X-Request-ID` = `ispbox` |
| | `Authorization` = `Bearer {access_token}` |
| **Body** | **None** |

---

## Passo 3 — Listar cobranças do serviço

| | |
|--|--|
| **Método** | `GET` |
| **URL (exemplo cliente 105, serviço 105)** | `https://zcnet.ispbox.com.br/api/v2/clientes/105/servicos/105/cobrancas` |
| **Postman (doc)** | `{{baseUrl}}/api/v2/clientes/{{clientesId}}/servicos/{{servicosId}}/cobrancas` |
| **Query (opcional, doc)** | `tipoServico` = `INTERNET` → `https://zcnet.ispbox.com.br/api/v2/clientes/105/servicos/105/cobrancas?tipoServico=INTERNET` |
| **Headers** | `X-Request-ID` = `ispbox` |
| | `Authorization` = `Bearer {access_token}` |
| **Body** | **None** |

---

## Passo 3b — Consultar **uma** cobrança (PIX do boleto no JSON)

Em muitos ambientes o **QR Code / Pix copia-e-cola** já vem no **GET** do detalhe da cobrança (dados do boleto), sem precisar do `POST` do passo 4.

| | |
|--|--|
| **Método** | `GET` |
| **URL (exemplo)** | `https://zcnet.ispbox.com.br/api/v2/clientes/608/servicos/11007/cobrancas/82092?tipoServico=INTERNET` |
| **Postman (doc)** | `{{baseUrl}}/api/v2/clientes/{{clientesId}}/servicos/{{servicosId}}/cobrancas/{{cobrancasId}}` |
| **Query (recomendado)** | `tipoServico` = `INTERNET` (ajuste se o serviço for outro tipo na doc) |
| **Headers** | `X-Request-ID` = `ispbox` |
| | `Authorization` = `Bearer {access_token}` |
| **Body** | **None** |

A API deste projeto, ao gerar PIX para o app, **consulta primeiro** este GET e extrai o payload (vários nomes de campo possíveis); se não houver, usa o **Passo 4** como fallback.

---

## Passo 4 — Gerar QR Code PIX

| | |
|--|--|
| **Método** | `POST` |
| **URL pronta (exemplo cobrança 73459)** | `https://zcnet.ispbox.com.br/api/v2/clientes/105/servicos/105/cobrancas/73459/pagamento/qrcode/gerar?tipo=PIX` |
| **Postman (doc)** | `{{baseUrl}}/api/v2/clientes/{{clientesId}}/servicos/{{servicosId}}/cobrancas/{{cobrancasId}}/pagamento/qrcode/gerar` |
| **Query (doc)** | `tipo` = `PIX` (obrigatório na documentação: `PIX` \| `PICPAY` \| `PIX_COBRANCA_HIBRIDA`) |
| **Headers** | `X-Request-ID` = `ispbox` |
| | `Authorization` = `Bearer {access_token}` |
| | `Accept` = `application/json` *(opcional)* |
| **Body** | **None** — POST sem corpo, como na collection |

Troque `105`, `105`, `73459` na URL pronta pelos teus `clientesId`, `servicosId`, `cobrancasId`.

---

## Resumo

- Só o **passo 1** manda coisa no **body** (form urlencoded).  
- Passos **2, 3, 3b, 4**: **sem body**; token vai no **header** `Authorization`.  
- IDs vão **na URL** (path), não no JSON.

Credenciais: mesmo `ISPBOX_CLIENT_ID` / `ISPBOX_CLIENT_SECRET` / host do `.env` da API.
