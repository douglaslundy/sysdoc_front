import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { painelEsusPublicApi } from '../../services/painelEsusApi';
import { ehAvisoDeChamada, origemDe } from './avisoChamada';
import { Moldura } from './Moldura';
import PlayerMidia from './PlayerMidia';
import { estadoInicial, ehUrlExterna, novosChamados, reduzir, volumePara } from './programacao';

const INTERVALO_EXTERNO_MS = 5000;

/**
 * Um lado do Painel PSF: o painel de senha (iframe) fica sempre montado e, por cima, a programação
 * de mídia aparece depois de X s sem chamada. A mídia só some da tela (nunca desmonta), então o vídeo
 * continua tocando, com volume baixo, enquanto o painel está na frente.
 */
export default function LadoComMidia({ url, titulo, programacao, somLiberado }) {
  const midias = programacao?.ativo ? (programacao.midias || []) : [];
  const midiasRef = useRef(midias);
  midiasRef.current = midias;

  const [estado, despachar] = useReducer((s, a) => reduzir(s, a, midiasRef.current), undefined, estadoInicial);
  const [seqChamada, setSeqChamada] = useState(0);
  const [rodada, setRodada] = useState(0);
  const iframeRef = useRef(null);
  const tempoMs = (programacao?.tempo_ocioso_s || 30) * 1000;
  const temMidia = midias.length > 0;
  const externa = ehUrlExterna(url);
  const cnes = programacao?.cnes;

  const chamar = useCallback(() => {
    despachar({ tipo: 'chamada' });
    setSeqChamada((n) => n + 1);
  }, []);

  // Painel na frente: depois de X s sem nova chamada, mostra a mídia.
  useEffect(() => {
    if (!temMidia || estado.modo !== 'painel') return undefined;
    const t = setTimeout(() => despachar({ tipo: 'ocioso' }), tempoMs);
    return () => clearTimeout(t);
  }, [temMidia, estado.modo, seqChamada, tempoMs]);

  // Painel avisa por postMessage no instante da chamada: o do SysDoc ao anunciar; o do e-SUS no bip
  // (script incluído pelo nginx do servidor do e-SUS). Aceita só do iframe deste lado e da origem dele.
  const origem = origemDe(url);
  useEffect(() => {
    if (!temMidia) return undefined;
    const ouvir = (e) => { if (ehAvisoDeChamada(e, iframeRef.current?.contentWindow, origem)) chamar(); };
    window.addEventListener('message', ouvir);
    return () => window.removeEventListener('message', ouvir);
  }, [temMidia, origem, chamar]);

  // Reserva para painel externo sem o script: com CNES configurado, detecta pelo banco do e-SUS.
  useEffect(() => {
    if (!temMidia || !externa || !cnes) return undefined;
    let anteriores = null;
    let ac = null;
    const ler = () => {
      if (ac) ac.abort();
      ac = new AbortController();
      painelEsusPublicApi.estado(cnes, { signal: ac.signal })
        .then((d) => {
          const r = novosChamados(anteriores, d?.chamados_recentes);
          anteriores = r.ids;
          if (r.houveChamada) chamar();
        })
        .catch(() => {});
    };
    ler();
    const id = setInterval(ler, INTERVALO_EXTERNO_MS);
    return () => { clearInterval(id); if (ac) ac.abort(); };
  }, [temMidia, externa, cnes, chamar]);

  const avancar = useCallback((tipo) => {
    despachar({ tipo });
    setRodada((n) => n + 1);
  }, []);

  if (!temMidia) return <Moldura url={url} titulo={titulo} />;

  const midia = midias[estado.indice % midias.length];
  const naFrente = estado.modo === 'midia';
  // Todas falharam: desmonta o player para não recarregar itens quebrados sem parar; a próxima chamada libera nova tentativa.
  const parado = estado.falhas >= midias.length;

  return (
    <div className="relative h-full w-full">
      <Moldura ref={iframeRef} url={url} titulo={titulo} />
      <div
        data-testid="camada-midia"
        data-visivel={naFrente ? 'sim' : 'nao'}
        className={`absolute inset-0 bg-black transition-opacity duration-500 ${naFrente ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden={!naFrente}
      >
        {!parado && <PlayerMidia
          key={`${midia.id}-${rodada}`}
          midia={midia}
          visivel={naFrente}
          volume={volumePara(estado.modo, programacao)}
          somLiberado={somLiberado}
          repetir={midias.length === 1}
          onFim={() => avancar('fim')}
          onFalha={() => avancar('falhou')}
        />}
      </div>
    </div>
  );
}
