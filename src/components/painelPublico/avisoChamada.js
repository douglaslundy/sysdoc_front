// Ponte entre o painel de senha (dentro do iframe) e o Painel PSF (página pai).
export const TIPO_CHAMADA = 'sysdoc:painel-chamada';

/** Avisa a página pai que houve chamada; fora de iframe não faz nada. */
export function avisarChamada(win = window) {
  if (!win.parent || win.parent === win) return;
  win.parent.postMessage({ tipo: TIPO_CHAMADA }, win.location.origin);
}

/** Só aceita aviso do mesmo site e vindo do iframe daquele lado. */
export function ehAvisoDeChamada(event, iframeWindow) {
  return event.origin === window.location.origin
    && !!iframeWindow
    && event.source === iframeWindow
    && event.data?.tipo === TIPO_CHAMADA;
}
