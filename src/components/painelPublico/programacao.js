// Lógica pura da programação de mídia de um lado do Painel PSF (sem React, para testar com facilidade).
// modo 'painel' = painel de senha na frente; 'midia' = vídeo/imagem na frente (o painel segue rodando por trás).

export const estadoInicial = () => ({ modo: 'painel', indice: 0, falhas: 0 });

const proximo = (indice, total) => (total ? (indice + 1) % total : 0);

export function reduzir(estado, acao, midias) {
  const total = midias.length;
  const todasFalharam = total > 0 && estado.falhas >= total;

  switch (acao.tipo) {
    case 'ocioso':
      return total && !todasFalharam ? { ...estado, modo: 'midia' } : estado;
    case 'chamada':
      // Se tudo tinha falhado, a chamada libera nova tentativa no próximo ocioso.
      return { ...estado, modo: 'painel', falhas: todasFalharam ? 0 : estado.falhas };
    case 'fim':
      return { ...estado, indice: proximo(estado.indice, total), falhas: 0 };
    case 'falhou': {
      if (todasFalharam) return estado;
      const falhas = estado.falhas + 1;
      // Todas falharam: fica no painel em vez de girar sem parar entre itens quebrados.
      return { indice: proximo(estado.indice, total), falhas, modo: falhas >= total ? 'painel' : estado.modo };
    }
    default:
      return estado;
  }
}

const fracao = (valor, padrao) => Math.min(100, Math.max(0, Number.isFinite(valor) ? valor : padrao)) / 100;

/** Volume do vídeo: com ele na tela (volume_midia) ou tocando por trás do painel (volume_fundo), 0–100. */
export const volumePara = (modo, prog = {}) => (modo === 'midia' ? fracao(prog.volume_midia, 100) : fracao(prog.volume_fundo, 15));

/** Compara os "em atendimento" com a leitura anterior; a primeira leitura (anteriores=null) nunca é chamada. */
export function novosChamados(anteriores, recentes) {
  const ids = new Set((recentes || []).map((r) => r.id));
  if (anteriores === null) return { ids, houveChamada: false };
  const houveChamada = [...ids].some((id) => !anteriores.has(id));
  return { ids, houveChamada };
}

export const ehUrlExterna = (url) => /^https?:\/\//i.test(String(url || '').trim());
