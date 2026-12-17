export const SUPA_URL = 'https://vzanntholxwbheajtpzd.supabase.co';
export const SUPA_KEY = 'sb_publishable_hhUOjq9ZzKg_RIeNehmjCA_7tAzuP3o';
export const sb = window.supabase.createClient(SUPA_URL, SUPA_KEY);

// Meta de faturamento do ano (plano estratégico 2027)
export const META_ANO = { 2027: 300000 };
// meta de clientes por mês (plano estratégico 2027, ~R$ 900 por cliente)
export const META_CLIENTES_MES = { '2027-02': 4, '2027-03': 10, '2027-04': 55, '2027-05': 18, '2027-06': 20, '2027-07': 22, '2027-08': 30, '2027-09': 45, '2027-10': 130 };
export const TICKET_META = 900;

export const TIPOS_PRODUTO = [
  ['vestido', 'Vestido'], ['blusa', 'Blusa'], ['avental', 'Avental'], ['acessorio', 'Acessório'], ['outro', 'Outro'],
];
export const CANAIS = [
  ['atelie', 'Ateliê'], ['online', 'Online'], ['evento', 'Evento'], ['local_grupo', 'No local do grupo'],
];
export const ORIGENS_CLIENTE = [
  ['instagram', 'Instagram'], ['indicacao', 'Indicação'], ['embaixadora', 'Embaixadora'], ['evento', 'Evento'],
  ['ja_cliente', 'Já era cliente'], ['grupo', 'Grupo'], ['outro', 'Outro'],
];
export const TIPOS_ACAO = [
  ['lancamento', 'Lançamento'], ['embaixadoras', 'Embaixadoras'], ['grupos', 'Grupos'], ['clube', 'Clube Fridas'],
  ['capsula', 'Cápsula'], ['evento', 'Evento'], ['conteudo', 'Conteúdo'], ['negociacao', 'Negociação'], ['campanha', 'Campanha'],
];
export const TIPOS_GRUPO = [
  ['desfile', 'Grupo de desfile'], ['empresa', 'Empresa'], ['amigas', 'Amigas'], ['familia', 'Família'], ['outro', 'Outro'],
];
export const EMBALAGEM_PADRAO = 7;
