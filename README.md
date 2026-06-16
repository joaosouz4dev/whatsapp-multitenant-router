# whatsapp-multitenant-router

Roteador multi-tenant para webhooks da API do WhatsApp (Cloud API). Um unico endpoint recebe eventos de varios clientes (tenants) e roteia cada mensagem para o tenant correto usando o `phone_number_id` que vem no payload.

Repositorio de exemplo que acompanha o artigo [Arquitetura multi-tenant para SaaS com WhatsApp](https://joaovictorsouza.dev/blog/arquitetura-multi-tenant-whatsapp-saas).

## Problema: varios clientes, um endpoint

Na WhatsApp Cloud API voce registra **um** webhook por App da Meta. Todos os seus clientes compartilham esse mesmo endpoint. Quando uma mensagem chega, o seu servidor precisa descobrir, a partir do proprio payload, a qual cliente aquela conversa pertence.

Se voce processar o evento sem identificar o tenant, corre dois riscos serios:

1. Vazamento de dados entre clientes (um tenant enxerga conversas de outro).
2. Um cliente com muito volume consumindo todos os recursos e degradando o servico dos demais (noisy neighbor).

## Roteamento por phone_number_id

Cada cliente tem um numero de WhatsApp proprio, e cada numero tem um `phone_number_id` unico atribuido pela Meta. Esse identificador chega dentro do payload do webhook, em `entry[].changes[].value.metadata.phone_number_id`.

O fluxo de roteamento e:

1. Extrair o `phone_number_id` do payload (`src/router.js`).
2. Resolver o tenant a partir desse id consultando o registro de tenants (`src/tenants.js`).
3. Se nenhum tenant for encontrado, **recusar** o processamento. Nunca processamos um evento sem tenant resolvido.

## Isolamento

Apos resolver o tenant, todo o processamento carrega o `tenantId` no contexto. As regras de isolamento sao:

- **Isolamento de dados:** toda leitura e escrita filtra por `tenantId`. Nenhuma query roda sem esse filtro.
- **Isolamento de quota:** cada tenant tem um limite proprio de requisicoes (`src/quota.js`). O contador e por tenant, entao um cliente acima do limite nao afeta os outros. Isso evita o efeito noisy neighbor.
- **Fail closed:** payload sem `phone_number_id` valido ou de um tenant desconhecido e rejeitado antes de qualquer processamento.

## Como rodar

```bash
npm install
cp .env.example .env
# edite .env com o META_APP_SECRET do seu App da Meta
npm start
```

O servidor sobe na porta definida em `PORT` (padrao 3000) e expoe `POST /webhook`.

Exemplo de chamada local (a assinatura precisa ser valida em producao; veja `src/server.js`):

```bash
curl -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -H "x-hub-signature-256: sha256=..." \
  -d '{"entry":[{"changes":[{"value":{"metadata":{"phone_number_id":"111111111"}}}]}]}'
```

## Nota do artigo

Este repositorio e intencionalmente minimo: cobre apenas roteamento, isolamento e quota em memoria para ilustrar a arquitetura. Em producao voce trocaria o registro de tenants e os contadores de quota por um banco de dados e um store distribuido (por exemplo Redis), e adicionaria persistencia, retries e observabilidade por tenant. A discussao completa esta em [Arquitetura multi-tenant para SaaS com WhatsApp](https://joaovictorsouza.dev/blog/arquitetura-multi-tenant-whatsapp-saas).
