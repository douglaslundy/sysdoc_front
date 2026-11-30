// Ponte entre o painel de senha (dentro do iframe) e o Painel PSF (página pai).
export const TIPO_CHAMADA = 'sysdoc:painel-chamada';

/** Avisa a página pai que houve chamada; fora de iframe não faz nada. */
export function avisarChamada(win = window) {
  if (!win.parent || win.parent === win) return;
  win.parent.postMessage({ tipo: TIPO_CHAMADA }, win.location.origin);
}

/** Origem (protocolo + host) da página do lado: caminho interno = o próprio SysDoc. */
export function origemDe(url) {
  try {
    return new URL(String(url || '/'), window.location.href).origin;
  } catch (_) {
    return window.location.origin;
  }
}

/**
 * Só aceita aviso vindo do iframe daquele lado e da origem esperada para ele
 * (o próprio SysDoc ou o painel externo do e-SUS, cujo script avisa no bip da chamada).
 */
export function ehAvisoDeChamada(event, iframeWindow, origemEsperada = window.location.origin) {
  return event.origin === origemEsperada
    && !!iframeWindow
    && event.source === iframeWindow
    && event.data?.tipo === TIPO_CHAMADA;
}
