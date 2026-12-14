import React, { useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Banner } from "../ui/banner";
import { Button } from "../ui/button";
import { CabecalhoDePagina } from "../ui/cabecalho-de-pagina";
import { CampoSelecao, CampoTexto } from "../ui/campos";
import { EditorTexto } from "../ui/editor-texto";
import { TextoFormatado } from "../ui/texto-formatado";
import { textoSemTags } from "../../utils/textoRico";
import {
  baixarAnexoOuvidoria, comentarManifestacao, destinatariosOuvidoria, encaminharManifestacao,
  mudarStatusManifestacao, obterManifestacao, responderManifestacao, revelarDadosOuvidoria,
} from "../../services/ouvidoria";
import { AuthContext } from "../../contexts/AuthContext";
import { StatusOuvidoria } from "./StatusOuvidoria";
import ouvidoriaPDF from "../../reports/ouvidoria";

const formatar = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "—");
const mensagem = (e, padrao) => e?.response?.data?.message || Object.values(e?.response?.data?.errors || {}).flat()[0] || padrao;

const ACOES = { registrada: "Registrada", respondida: "Respondida", resposta_alterada: "Resposta alterada", status: "Status alterado", comentario: "Comentário interno", encaminhada: "Encaminhada" };

export default function DetalheOuvidoria({ id }) {
  const router = useRouter();
  const { profile } = useContext(AuthContext);
  const [m, setM] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [resposta, setResposta] = useState("");
  const [novoStatus, setNovoStatus] = useState("");
  const [obsStatus, setObsStatus] = useState("");
  const [comentario, setComentario] = useState("");
  const [destinos, setDestinos] = useState([]);
  const [destinoId, setDestinoId] = useState("");
  const [destinoSec, setDestinoSec] = useState("");
  const [obsEnc, setObsEnc] = useState("");
  const [revelado, setRevelado] = useState(null);

  const carregar = useCallback(() =>
    obterManifestacao(id)
      .then((d) => { setM(d); setResposta(""); setErro(""); setRevelado(null); })
      .catch((e) => setErro(e?.response?.status === 404 ? "Manifestação não encontrada." : "Não foi possível carregar a manifestação.")), [id]);

  useEffect(() => { if (id) carregar(); }, [id, carregar]);
  useEffect(() => { if (m?.pode_agir) destinatariosOuvidoria().then(setDestinos).catch(() => setDestinos([])); }, [m?.pode_agir, m?.id]);

  const executar = async (fn, ok, limpar) => {
    setErro(""); setAviso("");
    try {
      await fn();
      setAviso(ok);
      limpar?.();
      await carregar();
    } catch (e) {
      setErro(mensagem(e, "Não foi possível concluir a ação."));
    }
  };

  const baixar = async (a) => {
    try {
      const blob = await baixarAnexoOuvidoria(m.id, a.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = a.original_name || "anexo";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setErro("Não foi possível baixar o anexo.");
    }
  };

  const revelar = async () => {
    setErro("");
    try {
      setRevelado(await revelarDadosOuvidoria(m.id));
    } catch (e) {
      setErro(mensagem(e, "Não foi possível revelar os dados."));
    }
  };

  const gerarPdf = () => ouvidoriaPDF(m, revelado || m).catch(() => setErro("Não foi possível gerar o PDF."));

  if (!m) return erro ? <Banner tom="perigo">{erro}</Banner> : <p className="text-sm text-muted-foreground">Carregando...</p>;

  const final = ["encerrada", "arquivada"].includes(m.status);
  const pode = m.pode_agir && !final;
  // Só o administrador reabre uma manifestação encerrada ou arquivada.
  const podeReabrir = m.pode_agir && final && profile === "admin";
  const destinoEscolhido = destinos.find((d) => String(d.id) === String(destinoId));

  return (
    <div className="flex flex-col gap-4">
      <CabecalhoDePagina
        titulo={m.protocolo}
        subtitulo={`${m.tipo_rotulo} · ${m.secretaria?.nome || ""}`}
        acoes={<><StatusOuvidoria status={m.status} /><Button variant="outline" onClick={gerarPdf}>Gerar PDF</Button><Button variant="outline" onClick={() => router.push("/sistema/ouvidoria")}>Voltar</Button></>}
      />
      {erro ? <Banner tom="perigo">{erro}</Banner> : null}
      {aviso ? <Banner tom="sucesso">{aviso}</Banner> : null}
      {!m.pode_agir ? <Banner tom="info">Somente leitura: esta manifestação foi encaminhada a outra secretaria.</Banner> : null}

      <section className="rounded-lg border border-input p-4 text-sm">
        <h2 className="mb-2 font-semibold">{m.assunto}</h2>
        <p className="whitespace-pre-wrap">{m.descricao}</p>
        <p className="mt-3 text-xs text-muted-foreground">
          Registrada em {formatar(m.created_at)} · Prazo {formatar(m.prazo_em)} · Responsável: {m.responsavel?.name || "—"}
        </p>
      </section>

      <section className="rounded-lg border border-input p-4 text-sm">
        <h2 className="mb-2 font-semibold">Cidadão</h2>
        {m.anonimo ? <p>Manifestação anônima.</p> : (
          <>
            <ul className="space-y-1">
              <li>Nome: {(revelado || m).nome}</li>
              {(revelado || m).email ? <li>E-mail: {(revelado || m).email}</li> : null}
              {(revelado || m).phone ? <li>Telefone: {(revelado || m).phone}</li> : null}
              {(revelado || m).cpf ? <li>CPF: {(revelado || m).cpf}</li> : null}
            </ul>
            {m.pode_agir && !revelado ? (
              <div className="mt-3">
                <Button variant="outline" onClick={revelar}>Mostrar dados</Button>
                <p className="mt-1 text-xs text-muted-foreground">O acesso aos dados completos fica registrado na auditoria.</p>
              </div>
            ) : null}
          </>
        )}
      </section>

      {m.anexos?.length ? (
        <section className="rounded-lg border border-input p-4 text-sm">
          <h2 className="mb-2 font-semibold">Anexos</h2>
          <ul className="space-y-1">
            {m.anexos.map((a) => (
              <li key={a.id}><button type="button" className="text-primary-text underline" onClick={() => baixar(a)}>{a.original_name || `Anexo ${a.id}`}</button></li>
            ))}
          </ul>
        </section>
      ) : null}

      {m.resposta ? (
        <section className="rounded-lg border border-input bg-surface p-4 text-sm">
          <h2 className="mb-2 font-semibold">Resposta oficial</h2>
          <TextoFormatado valor={m.resposta} />
          <p className="mt-2 text-xs text-muted-foreground">Respondida em {formatar(m.respondida_em)}</p>
        </section>
      ) : null}

      {pode ? (
        <section className="flex flex-col gap-4 rounded-lg border border-input p-4">
          <h2 className="font-semibold">Ações</h2>

          <div className="flex flex-col gap-2">
            <EditorTexto id="resposta" label="Resposta ao cidadão" maxLength={5000} value={resposta} onChange={setResposta} minAltura={160} />
            <div><Button disabled={textoSemTags(resposta).length < 5 || textoSemTags(resposta).length > 5000} onClick={() => executar(() => responderManifestacao(m.id, resposta), "Resposta registrada.")}>Responder</Button></div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="w-full sm:w-52">
              <CampoSelecao id="novo-status" label="Mudar status" value={novoStatus} onChange={(e) => setNovoStatus(e.target.value)}>
                <option value="">Selecione</option>
                <option value="em_analise">Em análise</option>
                <option value="encerrada">Encerrada</option>
                <option value="arquivada">Arquivada</option>
              </CampoSelecao>
            </div>
            <div className="min-w-0 flex-1"><CampoTexto id="obs-status" label="Observação (opcional)" maxLength={1000} value={obsStatus} onChange={(e) => setObsStatus(e.target.value)} /></div>
            <Button variant="outline" disabled={!novoStatus} onClick={() => executar(() => mudarStatusManifestacao(m.id, novoStatus, obsStatus || undefined), "Status atualizado.", () => { setNovoStatus(""); setObsStatus(""); })}>Alterar</Button>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="w-full sm:w-64">
              <CampoSelecao id="destino" label="Encaminhar para" value={destinoId} onChange={(e) => { setDestinoId(e.target.value); setDestinoSec(""); }}>
                <option value="">Selecione</option>
                {destinos.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </CampoSelecao>
            </div>
            <div className="w-full sm:w-52">
              <CampoSelecao id="destino-sec" label="Secretaria do destino" value={destinoSec} onChange={(e) => setDestinoSec(e.target.value)}>
                <option value="">Selecione</option>
                {(destinoEscolhido?.secretarias || []).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </CampoSelecao>
            </div>
            <div className="min-w-0 flex-1"><CampoTexto id="obs-enc" label="Observação (opcional)" maxLength={1000} value={obsEnc} onChange={(e) => setObsEnc(e.target.value)} /></div>
            <Button variant="outline" disabled={!destinoId || !destinoSec}
              onClick={() => executar(() => encaminharManifestacao(m.id, { user_id: Number(destinoId), secretaria_id: Number(destinoSec), observacao: obsEnc || undefined }), "Manifestação encaminhada.", () => { setDestinoId(""); setDestinoSec(""); setObsEnc(""); })}>
              Encaminhar
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <EditorTexto id="comentario" label="Comentário interno (o cidadão não vê)" maxLength={2000} value={comentario} onChange={setComentario} minAltura={100} />
            <div><Button variant="outline" disabled={textoSemTags(comentario).length < 2 || textoSemTags(comentario).length > 2000} onClick={() => executar(() => comentarManifestacao(m.id, comentario), "Comentário registrado.", () => setComentario(""))}>Comentar</Button></div>
          </div>
        </section>
      ) : null}

      {podeReabrir ? (
        <section className="flex flex-wrap items-end gap-2 rounded-lg border border-input p-4">
          <div className="min-w-0 flex-1"><CampoTexto id="obs-reabrir" label="Motivo da reabertura (opcional)" maxLength={1000} value={obsStatus} onChange={(e) => setObsStatus(e.target.value)} /></div>
          <Button variant="outline" onClick={() => executar(() => mudarStatusManifestacao(m.id, "em_analise", obsStatus || undefined), "Manifestação reaberta.", () => setObsStatus(""))}>Reabrir (em análise)</Button>
        </section>
      ) : null}

      <section className="rounded-lg border border-input p-4 text-sm">
        <h2 className="mb-2 font-semibold">Histórico</h2>
        <ul className="space-y-2">
          {(m.historico || []).map((h) => (
            <li key={h.id}>
              <span className="font-medium">{ACOES[h.acao] || h.acao}</span>
              {h.status_para ? ` → ${h.status_para.replace("_", " ")}` : ""}
              {h.interno ? <span className="ml-1 text-xs text-muted-foreground">(interno)</span> : null}
              <span className="ml-1 text-xs text-muted-foreground">{formatar(h.created_at)}{h.user?.name ? ` · ${h.user.name}` : " · cidadão"}</span>
              {h.observacao ? <TextoFormatado valor={h.observacao} className="text-muted-foreground" /> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
