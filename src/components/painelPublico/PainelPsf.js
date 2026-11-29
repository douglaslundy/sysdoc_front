import Head from 'next/head';
import { useState } from 'react';
import LadoComMidia from './LadoComMidia';
import { usePainelConfig } from './usePainelConfig';

const temProgramacao = (lado) => !!(lado?.ativo && lado.midias?.length);

/** Painel PSF: duas páginas lado a lado (esquerda com largura configurável, direita ocupa o resto). */
export default function PainelPsf() {
  const config = usePainelConfig();
  // Navegadores só deixam vídeo tocar com som depois de um toque na própria página.
  const [somLiberado, setSomLiberado] = useState(false);
  const lados = config?.lados || {};
  const pedirToque = !somLiberado && (temProgramacao(lados.esquerda) || temProgramacao(lados.direita));

  return (
    <div className="fixed inset-0 bg-black">
      <Head><title>Painel PSF</title></Head>
      {config && (
        <div className="flex h-full w-full flex-col md:flex-row" style={{ '--esq': `${config.largura_esquerda}%` }}>
          <div className="h-1/2 w-full md:h-full md:w-[var(--esq)] md:shrink-0">
            <LadoComMidia url={config.esquerda_url} titulo="Coluna esquerda" programacao={lados.esquerda} somLiberado={somLiberado} />
          </div>
          <div className="h-1/2 w-full md:h-full md:min-w-0 md:flex-1">
            <LadoComMidia url={config.direita_url} titulo="Coluna direita" programacao={lados.direita} somLiberado={somLiberado} />
          </div>
        </div>
      )}
      {pedirToque && (
        <button
          type="button"
          onClick={() => setSomLiberado(true)}
          className="fixed bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/90 px-5 py-2 text-sm font-medium text-black shadow-lg"
        >
          Toque aqui para ativar o som dos vídeos
        </button>
      )}
    </div>
  );
}
