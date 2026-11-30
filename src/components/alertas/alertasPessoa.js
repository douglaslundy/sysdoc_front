// Alertas por pessoa (tela /sistema/alertas): login de um usuário e ações com um cidadão, por CPF/CNS.
// Os valores de gatilho são os mesmos do back (config/alert_catalog.php, acoes_pessoa).

export const MODULOS_PESSOA = [
  { value: 'acesso', label: 'Acesso ao sistema' },
  { value: 'cidadao', label: 'Cidadão' },
  { value: 'esus', label: 'e-SUS (serviços do cidadão)' },
];

export const FREQUENCIAS = [
  { value: 'diaria', label: 'Diária' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensal', label: 'Mensal' },
];

export const GATILHOS_PESSOA = {
  acesso: [{ value: 'usuario_login', label: 'Usuário entrou no sistema' }],
  cidadao: [
    { value: 'cidadao_visualizado', label: 'Visualizar cadastro' },
    { value: 'cidadao_cadastrado', label: 'Cadastro' },
    { value: 'cidadao_editado', label: 'Edição do cadastro' },
    { value: 'cidadao_inativado', label: 'Inativação do cadastro' },
    { value: 'cidadao_historico', label: 'Consulta ao histórico' },
    { value: 'cidadao_fila_inserido', label: 'Inserção em fila' },
    { value: 'cidadao_fila_atualizado', label: 'Atualização na fila' },
    { value: 'cidadao_plano_tratamento', label: 'Plano de tratamento' },
    { value: 'cidadao_viagem_inserido', label: 'Inserção em viagem' },
    { value: 'cidadao_viagem_removido', label: 'Remoção da viagem' },
    { value: 'cidadao_viagem_agendada', label: 'Agendamento de viagem' },
    { value: 'cidadao_senha_emitida', label: 'Senha de atendimento emitida' },
    { value: 'cidadao_atendimento_iniciado', label: 'Atendimento iniciado' },
    { value: 'cidadao_exame_pedido', label: 'Pedido de exame' },
  ],
  // Varredura agendada da base do e-SUS (webhook do cron). Mesmos valores de config/alert_catalog.php (esus_gatilhos).
  esus: [
    { value: 'esus_qualquer', label: 'Qualquer serviço' },
    { value: 'esus_atendimento_medico', label: 'Consulta médica' },
    { value: 'esus_atendimento_enfermagem', label: 'Consulta de enfermagem' },
    { value: 'esus_atendimento_nutricao', label: 'Consulta de nutrição' },
    { value: 'esus_atendimento_outros', label: 'Atendimento de outros profissionais' },
    { value: 'esus_visita_domiciliar', label: 'Visita domiciliar' },
    { value: 'esus_odonto', label: 'Atendimento odontológico' },
    { value: 'esus_vacina', label: 'Vacinação' },
    { value: 'esus_procedimento', label: 'Procedimento' },
    { value: 'esus_atividade_coletiva', label: 'Atividade coletiva' },
    { value: 'esus_cadastro_atualizado', label: 'Cadastro atualizado' },
  ],
};

export const exigeAlvo = (modulo) => modulo === 'acesso' || modulo === 'cidadao' || modulo === 'esus';

/** Alerta que roda por agenda (frequência + horário) em vez de reagir a uma ação. */
export const usaAgenda = (modulo) => modulo === 'esus';

/** Cidadão e e-SUS: um alerta pode ter várias ações (gatilhos); a 1ª vira o `gatilho` principal. */
export const usaVariosGatilhos = (modulo) => modulo === 'cidadao' || modulo === 'esus';

export const gatilhosDoAlerta = (alerta) =>
  Array.isArray(alerta?.gatilhos) && alerta.gatilhos.length ? alerta.gatilhos : (alerta?.gatilho ? [alerta.gatilho] : []);

/** Rótulos das ações, para a listagem. */
export const rotuloGatilhos = (alerta) => {
  const opcoes = GATILHOS_PESSOA[alerta?.modulo] || [];
  return gatilhosDoAlerta(alerta).map((g) => opcoes.find((o) => o.value === g)?.label || g).join(', ');
};

// O 55 do Brasil é opcional: com ou sem ele, guarda DDD + número (o back põe o 55 no envio).
const semDdi = (digitos) => (/^55\d{10,11}$/.test(digitos) ? digitos.slice(2) : digitos);

export const textoParaTelefones = (texto) =>
  String(texto || '')
    .split(/[,;\n]+/)
    .map((t) => semDdi(t.replace(/\D+/g, '')))
    .filter(Boolean);

/** Máscara (35) 98429-7193 em cada número da lista; número incompleto fica como foi digitado. */
export const mascaraTelefone = (texto) => {
  const d = semDdi(String(texto || '').replace(/\D+/g, ''));
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
};

export const formatarTelefones = (texto) =>
  String(texto || '')
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map(mascaraTelefone)
    .join(', ');

/** Cópia editável de qualquer alerta: sempre um alerta novo e personalizado. */
export const duplicarAlerta = (alerta, formInicial) => ({
  ...formInicial,
  ...alerta,
  id: null,
  sistema: false,
  nome: `${alerta.nome || 'Alerta'} (cópia)`,
  variaveis: [],
  padrao_template: null,
  alvo_documento: alerta.alvo_documento || '',
  telefones: Array.isArray(alerta.telefones) ? alerta.telefones : [],
  gatilhos: gatilhosDoAlerta(alerta),
});
