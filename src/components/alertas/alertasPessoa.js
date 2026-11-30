// Alertas por pessoa (tela /sistema/alertas): login de um usuário e ações com um cidadão, por CPF/CNS.
// Os valores de gatilho são os mesmos do back (config/alert_catalog.php, acoes_pessoa).

export const MODULOS_PESSOA = [
  { value: 'acesso', label: 'Acesso ao sistema' },
  { value: 'cidadao', label: 'Cidadão' },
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
};

export const exigeAlvo = (modulo) => modulo === 'acesso' || modulo === 'cidadao';

export const textoParaTelefones = (texto) =>
  String(texto || '')
    .split(/[,;\n]+/)
    .map((t) => t.replace(/\D+/g, ''))
    .filter(Boolean);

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
});
