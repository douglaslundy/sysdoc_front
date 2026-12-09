import { limparAtiva } from "../store/ducks/secretaria";
import { isPublicPath } from "../constants/publicPaths";

export const MENSAGENS_SESSAO = {
  inatividade: "Sua sessão expirou por inatividade. Entre novamente.",
  encerrada: "Sua sessão foi encerrada, talvez porque a conta foi aberta em outro dispositivo. Entre novamente.",
};

let encerrando = false;

// Sessão caiu (inatividade ou login em outro dispositivo): limpa os cookies no BFF e vai ao login.
export async function encerrarSessao(code) {
  if (encerrando || typeof window === "undefined" || isPublicPath(window.location.pathname)) return;
  encerrando = true;
  limparAtiva();
  try { await fetch("/api/auth/logout", { method: "POST" }); } catch (_) {}
  window.location.replace(`/login?motivo=${code === "session_expired" ? "inatividade" : "encerrada"}`);
}
