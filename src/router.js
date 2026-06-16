// Roteamento do webhook do WhatsApp para o tenant correto.
//
// A WhatsApp Cloud API entrega todos os eventos em um unico endpoint.
// Identificamos o tenant a partir do phone_number_id presente no payload.

import { resolveTenant } from './tenants.js';

/**
 * Extrai o phone_number_id do payload do webhook da WhatsApp Cloud API.
 *
 * Caminho esperado:
 *   entry[].changes[].value.metadata.phone_number_id
 *
 * @param {object} payload Corpo do webhook.
 * @returns {string|null} O phone_number_id ou null se ausente.
 */
export function extractPhoneNumberId(payload) {
  const entry = payload?.entry?.[0];
  const change = entry?.changes?.[0];
  const phoneNumberId = change?.value?.metadata?.phone_number_id;
  return phoneNumberId || null;
}

/**
 * Resolve o tenant a partir do payload e retorna o contexto do tenant.
 *
 * Seguranca: nunca processar um evento sem tenant resolvido.
 * Lanca erro se o phone_number_id estiver ausente ou for de um tenant desconhecido.
 *
 * @param {object} payload Corpo do webhook.
 * @returns {object} Contexto do tenant resolvido.
 * @throws {Error} Se nao for possivel resolver o tenant.
 */
export function routeToTenant(payload) {
  const phoneNumberId = extractPhoneNumberId(payload);

  if (!phoneNumberId) {
    throw new Error('Payload sem phone_number_id: impossivel rotear.');
  }

  const tenant = resolveTenant(phoneNumberId);

  if (!tenant) {
    throw new Error(`Tenant desconhecido para phone_number_id ${phoneNumberId}.`);
  }

  return {
    tenantId: tenant.tenantId,
    name: tenant.name,
    crmWebhookUrl: tenant.crmWebhookUrl,
    quota: tenant.quota,
    phoneNumberId
  };
}
