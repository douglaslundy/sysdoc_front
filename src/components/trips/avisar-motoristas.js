import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { ArrowLeft, Check, CheckCheck, Clock, Loader2, PhoneOff, Send, Square, X } from "lucide-react";
import { api } from "../../services/api";
import { Button } from "../ui/button";
import { Banner } from "../ui/banner";
import { Carregando } from "../ui/carregando";
import { BarraDeProgresso } from "../ui/barra-de-progresso";
import { CabecalhoDePagina } from "../ui/cabecalho-de-pagina";
import { dataDeAmanha } from "./index";

// Pausa aleatória entre um motorista e outro: rajada de mensagens faz o WhatsApp derrubar o número.
const PAUSA_MIN = 15;
const PAUSA_MAX = 30;
const FALHAS_SEGUIDAS_PARA_PARAR = 2;

const sortearPausa = () => PAUSA_MIN + Math.floor(Math.random() * (PAUSA_MAX - PAUSA_MIN + 1));

export const formatarTempo = (segundos) => {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return min ? `${min} min ${seg} s` : `${seg} s`;
};

const SITUACAO = {
  aguardando: { texto: "aguardando", Icone: Clock, cor: "text-muted-foreground" },
  enviando: { texto: "enviando...", Icone: Loader2, cor: "text-primary-text" },
  enviado: { texto: "enviada", Icone: Check, cor: "text-success" },
  jaRecebeu: { texto: "enviada antes", Icone: CheckCheck, cor: "text-success" },
  falhou: { texto: "não enviada", Icone: X, cor: "text-danger" },
  semTelefone: { texto: "sem telefone", Icone: PhoneOff, cor: "text-danger" },
};

const AvisarMotoristas = () => {
  const router = useRouter();
  const [amanha] = useState(dataDeAmanha);
  const [previa, setPrevia] = useState(null);
  const [fila, setFila] = useState([]);
  const [fase, setFase] = useState("carregando"); // carregando | pronto | enviando | fim
  const [erro, setErro] = useState("");
  const [proximoEm, setProximoEm] = useState(0);
  const [restante, setRestante] = useState(0);
  const parar = useRef(false);

  useEffect(() => {
    parar.current = false;
    api
      .post("/trips/avisar-motoristas", { data: amanha.iso, previa: true })
      .then(({ data }) => {
        setPrevia(data);
        setFila((data.pendentes || []).map((m) => ({ ...m, situacao: "aguardando" })));
        setFase("pronto");
      })
      .catch((e) => {
        setErro(e?.response?.data?.message || "Não foi possível consultar os motoristas.");
        setFase("fim");
      });
    // Saiu da tela, o envio para: não pode continuar sem ninguém vendo.
    return () => {
      parar.current = true;
    };
  }, [amanha.iso]);

  const enviando = fase === "enviando";

  useEffect(() => {
    if (!enviando) return undefined;
    const aoFechar = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const aoTrocarDePagina = () => {
      if (window.confirm("O envio ainda não terminou. Se sair agora, os motoristas que faltam não recebem. Sair mesmo assim?")) return;
      router.events.emit("routeChangeError");
      // O Next 12 só cancela a troca de rota se o ouvinte lançar.
      throw "envio em andamento";
    };
    window.addEventListener("beforeunload", aoFechar);
    router.events.on("routeChangeStart", aoTrocarDePagina);
    return () => {
      window.removeEventListener("beforeunload", aoFechar);
      router.events.off("routeChangeStart", aoTrocarDePagina);
    };
  }, [enviando, router.events]);

  const marcar = (indice, situacao) => setFila((atual) => atual.map((m, i) => (i === indice ? { ...m, situacao } : m)));

  const iniciar = async () => {
    parar.current = false;
    setErro("");
    setFase("enviando");
    const lista = fila;
    // Sorteia todas as pausas antes, para o tempo restante bater com o que vai acontecer.
    const pausas = lista.slice(1).map(sortearPausa);
    let falhasSeguidas = 0;

    for (let i = 0; i < lista.length && !parar.current; i++) {
      const depois = pausas.slice(i).reduce((soma, p) => soma + p, 0);
      setRestante(depois);
      setProximoEm(0);
      marcar(i, "enviando");
      let situacao = "falhou";
      try {
        const { data } = await api.post("/trips/avisar-motoristas", { data: amanha.iso, driver_id: lista[i].driver_id });
        if (data.avisados) situacao = "enviado";
        else if (data.ja_avisados) situacao = "jaRecebeu";
      } catch (e) {
        if (e?.response?.status === 422) {
          marcar(i, "falhou");
          setErro(e.response.data?.message || "O servidor recusou o envio.");
          break;
        }
      }
      marcar(i, situacao);
      falhasSeguidas = situacao === "falhou" ? falhasSeguidas + 1 : 0;
      if (falhasSeguidas >= FALHAS_SEGUIDAS_PARA_PARAR) {
        setErro("Envio interrompido: duas falhas seguidas. Confira se o WhatsApp do sistema está conectado e tente de novo.");
        break;
      }
      if (i === lista.length - 1) break;

      // Conta pelo relógio: aba em segundo plano atrasa os temporizadores.
      const fim = Date.now() + pausas[i] * 1000;
      while (Date.now() < fim && !parar.current) {
        const falta = Math.ceil((fim - Date.now()) / 1000);
        setProximoEm(falta);
        setRestante(depois - pausas[i] + falta);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    setFase("fim");
  };

  const contar = (situacao) => fila.filter((m) => m.situacao === situacao).length;
  const enviados = contar("enviado");
  const falhas = contar("falhou");
  const processados = fila.length - contar("aguardando") - contar("enviando");
  const faltam = fila.length - processados;
  const percentual = fila.length ? Math.round((processados / fila.length) * 100) : 0;
  const estimativa = Math.max(fila.length - 1, 0) * Math.round((PAUSA_MIN + PAUSA_MAX) / 2);
  const atual = fila.find((m) => m.situacao === "enviando");
  const proximo = fila.find((m) => m.situacao === "aguardando");
  // A lista mostra todos os motoristas de amanhã, não só os que entram neste envio.
  const motoristas = [
    ...fila.map((m) => ({ chave: m.driver_id, nome: m.nome, situacao: m.situacao })),
    ...(previa?.nomes_ja_avisados || []).map((nome, i) => ({ chave: `ja-${i}`, nome, situacao: "jaRecebeu" })),
    ...(previa?.sem_telefone || []).map((nome, i) => ({ chave: `sem-${i}`, nome, situacao: "semTelefone" })),
  ];

  return (
    <>
      <CabecalhoDePagina titulo={`Avisar motoristas — viagens de ${amanha.br}`} subtitulo="Um motorista por vez, com uma pausa entre as mensagens para o WhatsApp não bloquear o número." />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {fase === "carregando" && <Carregando>Consultando viagens...</Carregando>}
        {erro && <Banner tom="perigo">{erro}</Banner>}
        {enviando && <Banner tom="alerta">Não feche esta tela até concluir o envio. No celular, mantenha a tela ligada.</Banner>}

        {fase === "pronto" && fila.length === 0 && (
          <Banner tom="info">
            {previa.viagens === 0
              ? `Nenhuma viagem com motorista para ${amanha.br}.`
              : `Ninguém para avisar: ${previa.ja_avisados} motorista(s) já recebeu(ram) as viagens de ${amanha.br}.`}
          </Banner>
        )}
        {fase === "pronto" && fila.length > 0 && (
          <p className="text-sm">
            {fila.length} motorista(s) vão receber no WhatsApp a rota, o horário de saída e a quantidade de pessoas. Tempo estimado: cerca de {formatarTempo(estimativa)}.
          </p>
        )}

        {(fase === "enviando" || (fase === "fim" && fila.length > 0)) && (
          <div className="flex flex-col gap-2">
            <p className="text-center font-display text-3xl font-extrabold">{percentual}%</p>
            <BarraDeProgresso valor={processados} maximo={fila.length} rotulo="Progresso do envio" tom="ok" />
            <p className="text-center text-sm">
              {processados} de {fila.length} processados{enviando ? ` · faltam cerca de ${formatarTempo(restante)}` : ""}
            </p>
            {enviando && atual && (
              <p role="status" className="text-center text-base">
                Enviando agora para <strong>{atual.nome}</strong>
              </p>
            )}
            {enviando && !atual && proximo && proximoEm > 0 && (
              <p className="text-center text-base">
                Próximo: <strong>{proximo.nome}</strong> em {proximoEm} s
              </p>
            )}
          </div>
        )}

        {fase === "fim" && fila.length > 0 && (
          <Banner tom={falhas || faltam ? "alerta" : "sucesso"}>
            {faltam ? "Envio parado." : "Envio concluído."} {enviados} enviado(s), {falhas} falha(s)
            {faltam ? `, ${faltam} sem envio` : ""}. {previa.ja_avisados + contar("jaRecebeu")} já tinha(m) recebido.
            {falhas || faltam ? " Ao enviar de novo, só quem não recebeu entra na lista." : ""}
          </Banner>
        )}
        {previa?.sem_telefone?.length > 0 && <Banner tom="alerta">Sem telefone no cadastro: {previa.sem_telefone.join(", ")}.</Banner>}

        {motoristas.length > 0 && (
          <ul aria-label="Motoristas" className="divide-y divide-border rounded-lg border border-border">
            <li aria-hidden className="flex justify-between gap-3 px-4 py-2 text-xs font-semibold text-muted-foreground uppercase">
              <span>Motorista</span>
              <span>Mensagem</span>
            </li>
            {motoristas.map((m) => {
              const { texto, Icone, cor } = SITUACAO[m.situacao];
              return (
                <li key={m.chave} className={`flex items-center justify-between gap-3 px-4 py-2 text-sm ${m.situacao === "enviando" ? "bg-primary/10 font-semibold" : ""}`}>
                  <span className="min-w-0 truncate">{m.nome}</span>
                  <span className={`flex shrink-0 items-center gap-1.5 ${cor}`}>
                    <Icone aria-hidden className={`size-4 ${m.situacao === "enviando" ? "animate-spin" : ""}`} /> {texto}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {fase === "pronto" && fila.length > 0 && (
            <Button type="button" onClick={iniciar}>
              <Send /> Iniciar envio
            </Button>
          )}
          {enviando ? (
            <Button type="button" variant="outline" onClick={() => { parar.current = true; }}>
              <Square /> Parar envio
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => router.push("/trips")}>
              <ArrowLeft /> Voltar às viagens
            </Button>
          )}
        </div>
      </div>
    </>
  );
};

export default AvisarMotoristas;
