// Registro de tenants.
//
// Mapa: phone_number_id -> dados do tenant.
// Em producao, troque este objeto por uma consulta a um banco de dados.
// Cada numero de WhatsApp (phone_number_id) pertence a exatamente um tenant.

const TENANTS_BY_PHONE_NUMBER_ID = {
  '111111111': {
    tenantId: 'acme',
    name: 'Acme Ltda',
    crmWebhookUrl: 'https://crm.acme.example/whatsapp',
    quota: 1000
  },
  '222222222': {
    tenantId: 'globex',
    name: 'Globex S.A.',
    crmWebhookUrl: 'https://hooks.globex.example/wpp',
    quota: 5000
  },
  '333333333': {
    tenantId: 'initech',
    name: 'Initech',
    crmWebhookUrl: 'https://initech.example/api/whatsapp',
    quota: 250
  }
};

/**
 * Resolve o tenant a partir do phone_number_id.
 *
 * @param {string} phoneNumberId Identificador do numero atribuido pela Meta.
 * @returns {object|null} Dados do tenant ou null se desconhecido.
 */
export function resolveTenant(phoneNumberId) {
  if (!phoneNumberId) {
    return null;
  }
  return TENANTS_BY_PHONE_NUMBER_ID[phoneNumberId] || null;
}

export { TENANTS_BY_PHONE_NUMBER_ID };
