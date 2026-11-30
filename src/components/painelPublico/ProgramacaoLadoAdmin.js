import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Banner } from '../ui/banner';
import { Button } from '../ui/button';
import { CampoSelecao, CampoTexto } from '../ui/campos';
import { Card, CardContent } from '../ui/card';
import { useConfirmacao } from '../ui/confirmacao';
import { Interruptor } from '../ui/interruptor';
import { ehUrlExterna } from './programacao';

const msgErro = (e) => e?.response?.data?.message || 'Não foi possível salvar.';
const NOME_TIPO = { youtube: 'YouTube', video: 'Vídeo enviado', imagem: 'Imagem' };

function previa(m) {
  if (m.tipo === 'youtube') return <img src={`https://img.youtube.com/vi/${m.src}/default.jpg`} alt="" className="h-10 w-16 rounded object-cover" />;
  if (m.tipo === 'imagem') return <img src={m.src} alt="" className="h-10 w-16 rounded object-cover" />;
  return <span className="flex h-10 w-16 items-center justify-center rounded bg-muted text-[11px] text-muted-foreground">vídeo</span>;
}

const nomeArquivo = (m) => (m.arquivo ? m.arquivo.split('/').pop() : m.url);

/** Programação de mídia de um lado do Painel PSF: liga/desliga, tempo ocioso, CNES e lista de itens. */
export default function ProgramacaoLadoAdmin({ lado, titulo, url, dados, onMudou }) {
  const [form, setForm] = useState({ ativo: false, tempo_ocioso_s: 30, cnes: '', volume_midia: 100, volume_fundo: 15 });
  const [novo, setNovo] = useState({ tipo: 'youtube', url: '', arquivo: null, duracao_s: 10 });
  const [progresso, setProgresso] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, dialogoConfirmacao] = useConfirmacao();

  useEffect(() => {
    setForm({
      ativo: !!dados?.ativo, tempo_ocioso_s: dados?.tempo_ocioso_s ?? 30, cnes: dados?.cnes || '',
      volume_midia: dados?.volume_midia ?? 100, volume_fundo: dados?.volume_fundo ?? 15,
    });
  }, [dados?.ativo, dados?.tempo_ocioso_s, dados?.cnes, dados?.volume_midia, dados?.volume_fundo]);

  const midias = dados?.midias || [];
  const externa = ehUrlExterna(url);
  const tempo = Number(form.tempo_ocioso_s);
  const tempoInvalido = !Number.isInteger(tempo) || tempo < 5 || tempo > 600;
  const cnesInvalido = externa && form.cnes !== '' && !/^\d{7}$/.test(form.cnes);
  const volMidia = Number(form.volume_midia);
  const volFundo = Number(form.volume_fundo);
  const volInvalido = (v) => !Number.isInteger(v) || v < 0 || v > 100;
  const volumesInvalidos = volInvalido(volMidia) || volInvalido(volFundo);
  const prefixo = `prog-${lado}`;

  const executar = async (acao, sucesso) => {
    setMsg(null);
    setOcupado(true);
    try {
      await acao();
      if (sucesso) setMsg({ tom: 'sucesso', texto: sucesso });
      onMudou?.();
    } catch (e) {
      setMsg({ tom: 'perigo', texto: msgErro(e) });
    } finally {
      setOcupado(false);
      setProgresso(null);
    }
  };

  const salvarLado = (e) => {
    e.preventDefault();
    executar(() => api.put(`/admin/painel-publico/lados/${lado}`, {
      ativo: form.ativo, tempo_ocioso_s: tempo, cnes: externa && form.cnes ? form.cnes : null,
      volume_midia: volMidia, volume_fundo: volFundo,
    }), 'Programação salva.');
  };

  const mover = (i, delta) => {
    const ids = midias.map((m) => m.id);
    [ids[i], ids[i + delta]] = [ids[i + delta], ids[i]];
    executar(() => api.put('/admin/painel-publico/midias/ordem', { lado, ids }));
  };

  const alterar = (m, campos) => executar(() => api.patch(`/admin/painel-publico/midias/${m.id}`, campos));
  const remover = async (m) => {
    const ok = await confirmar({
      titulo: 'Remover mídia',
      mensagem: m.arquivo ? 'O arquivo enviado será apagado do servidor. Esta ação não pode ser desfeita.' : 'Remover este item da programação?',
      confirmar: 'Apagar',
    });
    if (ok) executar(() => api.delete(`/admin/painel-publico/midias/${m.id}`));
  };

  const adicionar = (e) => {
    e.preventDefault();
    const corpo = new FormData();
    corpo.append('lado', lado);
    corpo.append('tipo', novo.tipo);
    if (novo.tipo === 'imagem') corpo.append('duracao_s', String(novo.duracao_s));
    if (novo.arquivo && novo.tipo !== 'youtube') corpo.append('arquivo', novo.arquivo);
    else if (novo.url) corpo.append('url', novo.url.trim());
    executar(async () => {
      await api.post('/admin/painel-publico/midias', corpo, {
        onUploadProgress: (ev) => ev.total && setProgresso(Math.round((ev.loaded / ev.total) * 100)),
      });
      setNovo((n) => ({ ...n, url: '', arquivo: null }));
    }, 'Mídia adicionada.');
  };

  // Lê o valor na hora do evento: dentro do updater o React já teria restaurado o campo controlado.
  const campoLado = (campo) => (e) => { const v = e.target.value.trim(); setForm((f) => ({ ...f, [campo]: v })); };
  const setNovoCampo = (campo) => (e) => { const v = e.target.value; setNovo((n) => ({ ...n, [campo]: v })); };
  const escolherArquivo = (e) => { const f = e.target.files?.[0] || null; setNovo((n) => ({ ...n, arquivo: f })); };

  return (
    <Card>
      <CardContent>
        <div className="grid gap-4">
          <h3 className="text-base font-semibold text-foreground">{titulo}</h3>
          {dialogoConfirmacao}
          {msg && <Banner tom={msg.tom} onDispensar={() => setMsg(null)}>{msg.texto}</Banner>}

          <form onSubmit={salvarLado} className="grid gap-4">
            <Interruptor id={`${prefixo}-ativo`} marcado={form.ativo} aoMudar={(v) => setForm((f) => ({ ...f, ativo: v }))}>
              Programação de mídia (vídeos e imagens entre as chamadas)
            </Interruptor>
            <CampoTexto id={`${prefixo}-tempo`} label="Tempo sem chamada para mostrar a mídia (s)" type="number" min={5} max={600}
              value={form.tempo_ocioso_s} onChange={campoLado('tempo_ocioso_s')}
              erro={tempoInvalido ? 'Informe de 5 a 600 segundos.' : null}
              dica="Também é o tempo que o painel fica na frente depois de cada chamada." />
            {externa && (
              <>
                <CampoTexto id={`${prefixo}-cnes`} label="CNES da unidade (opcional)" inputMode="numeric" maxLength={7}
                  value={form.cnes} onChange={campoLado('cnes')}
                  erro={cnesInvalido ? 'O CNES tem 7 dígitos.' : null}
                  dica="O painel do e-SUS avisa sozinho no bip da chamada. Preencha só se ele deixar de avisar (reserva pelo banco do e-SUS, atraso de até 5 s)." />
              </>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTexto id={`${prefixo}-vol-midia`} label="Volume com o vídeo na tela (%)" type="number" min={0} max={100}
                value={form.volume_midia} onChange={campoLado('volume_midia')}
                erro={volInvalido(volMidia) ? 'De 0 a 100.' : null} />
              <CampoTexto id={`${prefixo}-vol-fundo`} label="Volume com o painel na frente (%)" type="number" min={0} max={100}
                value={form.volume_fundo} onChange={campoLado('volume_fundo')}
                erro={volInvalido(volFundo) ? 'De 0 a 100.' : null}
                dica="O vídeo continua tocando por trás; 0 deixa mudo enquanto a senha aparece." />
            </div>
            <div><Button type="submit" disabled={ocupado || tempoInvalido || cnesInvalido || volumesInvalidos}>Salvar lado</Button></div>
          </form>

          <div className="grid gap-2">
            {midias.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma mídia cadastrada.</p>}
            {midias.map((m, i) => (
              <div key={m.id} className={`flex flex-wrap items-center gap-3 rounded border border-border p-2 ${m.ativo ? '' : 'opacity-60'}`}>
                {previa(m)}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{i + 1}. {NOME_TIPO[m.tipo]}</p>
                  <p className="truncate text-xs text-muted-foreground">{nomeArquivo(m)}</p>
                </div>
                {m.tipo === 'imagem' && (
                  <label className="flex items-center gap-1 text-xs text-muted-foreground">
                    <input type="number" min={3} max={600} defaultValue={m.duracao_s} aria-label={`Segundos da imagem ${i + 1}`}
                      className="w-16 rounded border border-border bg-transparent px-1 py-0.5 text-foreground"
                      onBlur={(e) => { const v = Number(e.target.value); if (v !== m.duracao_s && v >= 3 && v <= 600) alterar(m, { duracao_s: v }); }} />
                    s
                  </label>
                )}
                <Interruptor id={`${prefixo}-m${m.id}`} marcado={m.ativo} aoMudar={(v) => alterar(m, { ativo: v })}>Ativa</Interruptor>
                <Button type="button" size="xs" variant="outline" disabled={ocupado || i === 0} onClick={() => mover(i, -1)} aria-label={`Subir item ${i + 1}`}>↑</Button>
                <Button type="button" size="xs" variant="outline" disabled={ocupado || i === midias.length - 1} onClick={() => mover(i, 1)} aria-label={`Descer item ${i + 1}`}>↓</Button>
                <Button type="button" size="xs" variant="destructive" disabled={ocupado} onClick={() => remover(m)}>Remover</Button>
              </div>
            ))}
          </div>

          <form onSubmit={adicionar} className="grid gap-3 rounded border border-dashed border-border p-3">
            <CampoSelecao id={`${prefixo}-novo-tipo`} label="Adicionar mídia" value={novo.tipo}
              onChange={(e) => setNovo({ tipo: e.target.value, url: '', arquivo: null, duracao_s: 10 })}>
              <option value="youtube">Link do YouTube</option>
              <option value="video">Enviar vídeo (mp4/webm, até 200 MB)</option>
              <option value="imagem">Imagem (enviar ou link)</option>
            </CampoSelecao>
            {novo.tipo === 'youtube' && (
              <CampoTexto id={`${prefixo}-novo-yt`} label="Link do YouTube" placeholder="https://www.youtube.com/watch?v=..." value={novo.url} onChange={setNovoCampo('url')} />
            )}
            {novo.tipo === 'video' && (
              <CampoTexto id={`${prefixo}-novo-video`} label="Arquivo de vídeo" type="file" accept="video/mp4,video/webm" onChange={escolherArquivo} />
            )}
            {novo.tipo === 'imagem' && (
              <>
                <CampoTexto id={`${prefixo}-novo-img`} label="Arquivo da imagem (jpg, png ou webp, até 10 MB)" type="file" accept="image/jpeg,image/png,image/webp" onChange={escolherArquivo} />
                <CampoTexto id={`${prefixo}-novo-imgurl`} label="ou link da imagem (https://)" value={novo.url} onChange={setNovoCampo('url')} disabled={!!novo.arquivo} />
                <CampoTexto id={`${prefixo}-novo-dur`} label="Tempo na tela (s)" type="number" min={3} max={600} value={novo.duracao_s} onChange={setNovoCampo('duracao_s')} />
              </>
            )}
            {progresso !== null && <p className="text-xs text-muted-foreground">Enviando... {progresso}%</p>}
            <div><Button type="submit" variant="secondary" disabled={ocupado}>Adicionar</Button></div>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
