import { sb } from './config.js?v=5';
import { q } from './ui.js?v=5';

// estado global do app
export const S = {
  email: null,
  membro: null,        // { email, nome, papel }
  produtos: [],        // com .custo para administradoras
  formas: [],
  taxas: {},           // `${forma_id}|${parcelas}` -> taxa %
  acoes: [],
  embaixadoras: [],    // v_embaixadoras (com saldo de crédito)
  grupos: [],          // v_grupos (com trajes e faixa)
  clientes: [],
  categorias: [],      // categorias do financeiro (só administradoras)
  tela: 'inicio',
};

export const isAdmin = () => S.membro?.papel === 'admin';

// window.CP guarda as funções chamadas pelos botões (onclick="CP.algo()")
export const CP = (window.CP = window.CP || {});

export async function carregarCadastros() {
  const [prod, formas, taxas, acoes, emb, grupos, clientes] = await Promise.all([
    q(sb.from('produtos').select('*').order('tipo').order('nome').range(0, 9999)),
    q(sb.from('formas_pagamento').select('*').order('ordem').range(0, 999)),
    q(sb.from('forma_taxas').select('*').range(0, 9999)),
    q(sb.from('acoes').select('*').order('inicio', { nullsFirst: false }).range(0, 999)),
    q(sb.from('v_embaixadoras').select('*').order('nome').range(0, 999)),
    q(sb.from('v_grupos').select('*').order('nome').range(0, 999)),
    q(sb.from('clientes').select('*').order('nome').range(0, 9999)),
  ]);
  if (isAdmin()) {
    const custos = await q(sb.from('produto_custos').select('*').range(0, 9999));
    const m = Object.fromEntries(custos.map(c => [c.produto_id, Number(c.custo)]));
    prod.forEach(p => { p.custo = m[p.id] ?? 0; });
    S.categorias = await q(sb.from('categorias_fin').select('*').order('tipo').order('nome').range(0, 999));
  }
  S.produtos = prod;
  S.formas = formas;
  S.taxas = Object.fromEntries(taxas.map(t => [`${t.forma_id}|${t.parcelas}`, Number(t.taxa_pct)]));
  S.acoes = acoes;
  S.embaixadoras = emb;
  S.grupos = grupos;
  S.clientes = clientes;
}

export async function recarregarEmbGrupos() {
  const [emb, grupos] = await Promise.all([
    q(sb.from('v_embaixadoras').select('*').order('nome').range(0, 999)),
    q(sb.from('v_grupos').select('*').order('nome').range(0, 999)),
  ]);
  S.embaixadoras = emb;
  S.grupos = grupos;
}

export const taxaDe = (formaId, parcelas) => S.taxas[`${formaId}|${parcelas}`] ?? 0;
