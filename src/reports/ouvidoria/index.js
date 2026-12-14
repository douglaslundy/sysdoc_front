import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { STATUS_OUVIDORIA } from '../../components/ouvidoria/StatusOuvidoria';

const ACOES = {
  registrada: 'Registrada', respondida: 'Respondida', resposta_alterada: 'Resposta alterada',
  status: 'Status alterado', encaminhada: 'Encaminhada',
};
const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

const formatar = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');

// Texto rico (HTML do editor) em texto puro, mantendo parágrafos e itens de lista.
const htmlParaTexto = (valor) => String(valor || '')
  .replace(/<\/(p|div|h[1-3]|blockquote)>/gi, '\n\n')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<li[^>]*>/gi, '• ')
  .replace(/<\/li>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTIDADES[e])
  .replace(/\n{3,}/g, '\n\n')
  .trim();

async function carregarBrasao() {
  try {
    const resposta = await fetch('/file/brasao.png');
    if (!resposta.ok) return null;
    const blob = await resposta.blob();
    return await new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onloadend = () => resolve(leitor.result);
      leitor.onerror = reject;
      leitor.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const secao = (titulo) => ({ text: titulo, bold: true, fontSize: 11, color: '#1e3a5f', margin: [0, 12, 0, 4] });
// Borda fina e discreta em volta dos blocos de relato e de resposta.
const caixa = (conteudo) => ({
  table: { widths: ['*'], body: [[{ stack: conteudo, margin: [6, 5, 6, 5] }]] },
  layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#c4c4c4', vLineColor: () => '#c4c4c4' },
});
const campo = (rotulo, valor) => ({ text: [{ text: `${rotulo}: `, bold: true }, String(valor ?? '—')], margin: [0, 1, 0, 1] });

/** Gera o PDF da manifestação (com brasão) e abre em nova aba. `dadosCidadao` é o que está visível na tela. */
export default async function ouvidoriaPDF(m, dadosCidadao) {
  pdfMake.vfs = pdfFonts.pdfMake.vfs;
  const brasao = await carregarBrasao();
  const cidadao = dadosCidadao || m;
  const status = STATUS_OUVIDORIA[m.status]?.rotulo || m.status || '—';

  const cabecalho = [
    ...(brasao ? [{ image: brasao, width: 60, alignment: 'center', margin: [0, 0, 0, 6] }] : []),
    { text: 'PREFEITURA MUNICIPAL DE ILICÍNEA', bold: true, fontSize: 13, alignment: 'center' },
    { text: m.secretaria?.nome || 'Ouvidoria', fontSize: 10, alignment: 'center', margin: [0, 2, 0, 0] },
    { text: 'OUVIDORIA - MANIFESTAÇÃO', bold: true, fontSize: 12, alignment: 'center', margin: [0, 10, 0, 0] },
    { canvas: [{ type: 'line', x1: 0, y1: 4, x2: 515, y2: 4, lineWidth: 1 }], margin: [0, 4, 0, 6] },
  ];

  const corpo = [
    campo('Protocolo', m.protocolo),
    campo('Tipo', m.tipo_rotulo),
    campo('Status', status),
    campo('Registrada em', formatar(m.created_at)),
    campo('Prazo', formatar(m.prazo_em)),
    campo('Responsável', m.responsavel?.name),

    secao('CIDADÃO'),
    ...(m.anonimo ? [{ text: 'Manifestação anônima.' }] : [
      campo('Nome', cidadao.nome),
      ...(cidadao.email ? [campo('E-mail', cidadao.email)] : []),
      ...(cidadao.phone ? [campo('Telefone', cidadao.phone)] : []),
      ...(cidadao.cpf ? [campo('CPF', cidadao.cpf)] : []),
    ]),

    secao('MANIFESTAÇÃO'),
    caixa([
      { text: m.assunto, bold: true, margin: [0, 0, 0, 4] },
      { text: htmlParaTexto(m.descricao) || '—', alignment: 'justify' },
    ]),

    ...(m.resposta ? [
      secao('RESPOSTA OFICIAL'),
      caixa([
        { text: htmlParaTexto(m.resposta), alignment: 'justify' },
        { text: `Respondida em ${formatar(m.respondida_em)}`, fontSize: 8, color: '#555', margin: [0, 4, 0, 0] },
      ]),
    ] : []),
  ];

  // Comentários internos não saem no PDF: o documento pode ser entregue ao cidadão.
  const historico = (m.historico || []).filter((h) => !h.interno);
  if (historico.length) {
    corpo.push(secao('HISTÓRICO'));
    corpo.push({
      ul: historico.map((h) => ({
        text: [
          { text: ACOES[h.acao] || h.acao, bold: true },
          h.status_para ? ` → ${String(h.status_para).replace('_', ' ')}` : '',
          { text: `  ${formatar(h.created_at)}${h.user?.name ? ` · ${h.user.name}` : ' · cidadão'}`, fontSize: 8, color: '#555' },
          h.observacao ? `\n${htmlParaTexto(h.observacao)}` : '',
        ],
        margin: [0, 0, 0, 3],
      })),
    });
  }

  const doc = {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 50],
    defaultStyle: { fontSize: 10 },
    content: [...cabecalho, ...corpo],
    footer: (pagina, total) => ({
      text: `Emitido em ${new Date().toLocaleString('pt-BR')} · Página ${pagina} de ${total}`,
      alignment: 'center', fontSize: 8, color: '#777', margin: [0, 15, 0, 0],
    }),
  };

  pdfMake.createPdf(doc).open();
}
