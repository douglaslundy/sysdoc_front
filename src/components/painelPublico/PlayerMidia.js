import { useEffect, useRef } from 'react';

const LIMITE_YOUTUBE_MS = 15000;

// Promessa única para a API de iframe do YouTube (carrega o script uma vez só).
let apiYoutube = null;
function carregarApiYoutube() {
  if (typeof window === 'undefined') return Promise.reject(new Error('sem janela'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiYoutube) {
    apiYoutube = new Promise((resolve, reject) => {
      const anterior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (anterior) anterior(); resolve(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { apiYoutube = null; reject(new Error('YouTube indisponível')); };
      document.head.appendChild(s);
    });
  }
  return apiYoutube;
}

// Guarda a função mais recente sem reiniciar efeitos a cada render.
function useUltima(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return ref;
}

/** Imagem: conta o tempo só enquanto está na tela; com o painel na frente a contagem pausa. */
function Imagem({ midia, visivel, onFim, onFalha }) {
  const restanteRef = useRef((midia.duracao_s || 10) * 1000);
  const fim = useUltima(onFim);

  useEffect(() => {
    if (!visivel) return undefined;
    const inicio = Date.now();
    const t = setTimeout(() => fim.current(), restanteRef.current);
    return () => {
      clearTimeout(t);
      restanteRef.current = Math.max(0, restanteRef.current - (Date.now() - inicio));
    };
  }, [visivel, fim]);

  return <img src={midia.src} alt="" className="h-full w-full object-contain" onError={onFalha} />;
}

function VideoArquivo({ midia, volume, somLiberado, repetir, onFim, onFalha }) {
  const ref = useRef(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.volume = volume;
    v.muted = !somLiberado;
    // Navegador pode ter bloqueado o autoplay; tenta de novo ao liberar o som.
    if (v.paused) v.play?.()?.catch?.(() => {});
  }, [volume, somLiberado]);

  return (
    <video
      ref={ref}
      src={midia.src}
      className="h-full w-full object-contain"
      autoPlay
      playsInline
      muted={!somLiberado}
      loop={repetir}
      onEnded={onFim}
      onError={onFalha}
    />
  );
}

function VideoYoutube({ midia, volume, somLiberado, onFim, onFalha }) {
  const alvoRef = useRef(null);
  const playerRef = useRef(null);
  const fim = useUltima(onFim);
  const falha = useUltima(onFalha);
  const som = useUltima({ volume, somLiberado });

  const aplicarSom = (p) => {
    if (!p?.setVolume) return;
    p.setVolume(Math.round(som.current.volume * 100));
    if (som.current.somLiberado) p.unMute(); else p.mute();
  };

  useEffect(() => {
    let vivo = true;
    // Rede que segura o script do YouTube não pode deixar a tela preta: após 15 s conta como falha.
    const limite = setTimeout(() => { if (vivo && !playerRef.current) { vivo = false; falha.current(); } }, LIMITE_YOUTUBE_MS);
    carregarApiYoutube()
      .then((YT) => {
        if (!vivo || !alvoRef.current) return;
        clearTimeout(limite);
        playerRef.current = new YT.Player(alvoRef.current, {
          videoId: midia.src,
          width: '100%',
          height: '100%',
          playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, mute: 1 },
          events: {
            onReady: (e) => { aplicarSom(e.target); e.target.playVideo(); },
            onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) fim.current(); },
            onError: () => falha.current(),
          },
        });
      })
      .catch(() => vivo && falha.current());
    return () => {
      vivo = false;
      clearTimeout(limite);
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
  }, [midia.src]); // só recria o player quando muda o vídeo; callbacks vêm por ref

  useEffect(() => { aplicarSom(playerRef.current); });

  return <div className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full"><div ref={alvoRef} /></div>;
}

/** Renderiza o item atual da programação: vídeo enviado, YouTube ou imagem. */
export default function PlayerMidia(props) {
  const { tipo } = props.midia;
  if (tipo === 'imagem') return <Imagem {...props} />;
  if (tipo === 'youtube') return <VideoYoutube {...props} />;
  return <VideoArquivo {...props} />;
}
