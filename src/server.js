// Servidor Express multi-tenant para o webhook do WhatsApp.
//
// Fluxo de cada requisicao:
//   1. Valida a assinatura x-hub-signature-256 (autenticidade do payload).
//   2. Resolve o tenant via router (phone_number_id -> tenant).
//   3. Aplica a quota por tenant (evita noisy neighbor).
//   4. Processa de forma isolada, sempre filtrando por tenantId.

import crypto from 'node:crypto';
import express from 'express';

import { routeToTenant } from './router.js';
import { consume } from './quota.js';

const PORT = process.env.PORT || 3000;
const META_APP_SECRET = process.env.META_APP_SECRET || '';

const app = express();

// Precisamos do corpo bruto (raw) para validar a assinatura HMAC.
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);

/**
 * Valida a assinatura x-hub-signature-256 enviada pela Meta.
 * A assinatura e um HMAC SHA-256 do corpo bruto, com o META_APP_SECRET.
 *
 * @param {import('express').Request} req
 * @returns {boolean} true se a assinatura for valida.
 */
function isValidSignature(req) {
  const signature = req.get('x-hub-signature-256');

  if (!signature || !META_APP_SECRET || !req.rawBody) {
    return false;
  }

  const expected =
    'sha256=' +
    crypto.createHmac('sha256', META_APP_SECRET).update(req.rawBody).digest('hex');

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  // Comparacao em tempo constante exige buffers do mesmo tamanho.
  if (sigBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuffer, expectedBuffer);
}

/**
 * Processa o evento de forma isolada por tenant.
 *
 * Isolamento de dados: todo acesso a dados (leitura ou escrita) DEVE filtrar
 * por tenant.tenantId. Nenhuma query roda sem esse filtro, garantindo que um
 * tenant nunca enxergue dados de outro.
 *
 * @param {object} tenant Contexto do tenant resolvido pelo router.
 * @param {object} payload Corpo do webhook.
 */
async function processForTenant(tenant, payload) {
  // Exemplo ilustrativo. Em producao, persistencia e integracoes (CRM, etc.)
  // sempre recebem tenant.tenantId como chave de particionamento.
  console.log(
    `[${tenant.tenantId}] processando evento de ${tenant.name} ` +
      `(phone_number_id=${tenant.phoneNumberId})`
  );
  // Ex.: await db.messages.insert({ tenantId: tenant.tenantId, ...payload });
  // Ex.: await forwardToCrm(tenant.crmWebhookUrl, { tenantId: tenant.tenantId, ...payload });
}

app.post('/webhook', async (req, res) => {
  // 1. Autenticidade: rejeita payloads sem assinatura valida.
  if (!isValidSignature(req)) {
    return res.status(401).json({ error: 'assinatura invalida' });
  }

  let tenant;
  try {
    // 2. Roteamento: resolve o tenant pelo phone_number_id.
    //    Lanca erro se o tenant for desconhecido (fail closed).
    tenant = routeToTenant(req.body);
  } catch (err) {
    console.warn('roteamento recusado:', err.message);
    return res.status(404).json({ error: 'tenant nao resolvido' });
  }

  // 3. Quota por tenant: isola consumo e evita noisy neighbor.
  const result = consume(tenant.tenantId, tenant.quota);
  if (!result.allowed) {
    console.warn(`[${tenant.tenantId}] quota excedida (limite=${tenant.quota})`);
    return res.status(429).json({ error: 'quota excedida' });
  }

  try {
    // 4. Processamento isolado por tenant.
    await processForTenant(tenant, req.body);
  } catch (err) {
    console.error(`[${tenant.tenantId}] erro ao processar:`, err.message);
    return res.status(500).json({ error: 'erro interno' });
  }

  // A Meta espera 200 rapido para nao reentregar o evento.
  return res.status(200).json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`whatsapp-multitenant-router ouvindo na porta ${PORT}`);
});

export { app };
