// Quota por tenant, em memoria.
//
// Cada tenant tem um contador proprio. Como os contadores sao isolados por
// tenantId, um cliente que estoura o limite nao afeta os demais. Isso evita
// o efeito noisy neighbor, em que um tenant de alto volume degrada o servico
// dos outros.
//
// Em producao, troque este mapa por um store distribuido com janela de tempo
// (por exemplo Redis com expiracao), para que a contagem funcione entre
// multiplas instancias.

const counters = new Map();

/**
 * Consome uma unidade de quota do tenant, respeitando o limite.
 *
 * @param {string} tenantId Identificador do tenant.
 * @param {number} limit Limite maximo de requisicoes para este tenant.
 * @returns {{ allowed: boolean, used: number, remaining: number }}
 */
export function consume(tenantId, limit) {
  if (!tenantId) {
    throw new Error('consume requer um tenantId.');
  }

  const current = counters.get(tenantId) || 0;

  if (current >= limit) {
    return { allowed: false, used: current, remaining: 0 };
  }

  const used = current + 1;
  counters.set(tenantId, used);

  return { allowed: true, used, remaining: limit - used };
}

/**
 * Reinicia o contador de um tenant (util para testes ou janelas de tempo).
 *
 * @param {string} tenantId Identificador do tenant.
 */
export function reset(tenantId) {
  counters.delete(tenantId);
}
