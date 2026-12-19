import { sb, TIPOS_PRODUTO, ORIGENS_CLIENTE, TIPOS_ACAO, TIPOS_GRUPO } from './config.js?v=29';
import { $, esc, brl, num, r2, inputNum, dataBR, fone, digitos, semAcento, label, toast, q, abrirModal, fecharModal, sw } from './ui.js?v=29';
import { S, CP, carregarCadastros } from './state.js?v=29';
import { camposEndereco, lerEndereco, temEndereco } from './clientes.js?v=29';

const cd = (CP.cd = {});
const ABAS = [
  ['produtos', 'Produtos'], ['clientes', 'Clientes'], ['pagamentos', 'Pagamentos'], ['acoes', 'Ações e descontos'],
  ['embaixadoras', 'Embaixadoras'], ['grupos', 'Grupos'], ['categorias', 'Categorias do financeiro'], ['equipe', 'Equipe'],
];
let aba = 'produtos';
let buscaCli = '';

export function telaCadastros() {
  $('view').innerHTML = `<div class="page-title">Cadastros</div>
    <div class="tabs">${ABAS.map(([k, l]) => `<button class="chip sm ${aba === k ? 'on' : ''}" onclick="CP.cd.aba('${k}')">${l}</button>`).join('')}</div>
    <div id="cd-corpo"></div>`;
  ({ produtos, clientes, pagamentos, acoes, embaixadoras, grupos, categorias, equipe })[aba]();
}
cd.aba = a => { aba = a; telaCadastros(); };

/* ============ formulário genérico ============ */
function campo(f, o) {
  const v = o[f.k];
  const id = `f-${f.k}`;
  if (f.t === 'bool') return `<div class="toggle" onclick="CP.cd.tg('${f.k}')"><span>${f.l}</span><span id="${id}" data-on="${v ? 1 : 0}">${sw(v)}</span></div>`;
  let input;
  if (f.t === 'select') input = `<select id="${id}">${f.vazio ? `<option value="">${f.vazio}</option>` : ''}${f.opts.map(([a, b]) => `<option value="${a}" ${v === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  else if (f.t === 'textarea') input = `<textarea id="${id}">${esc(v)}</textarea>`;
  else if (f.t === 'num') input = `<input id="${id}" inputmode="decimal" value="${inputNum(v)}">`;
  else if (f.t === 'int') input = `<input id="${id}" inputmode="numeric" value="${v ?? ''}">`;
  else if (f.t === 'date') input = `<input id="${id}" type="date" value="${v || ''}">`;
  else if (f.t === 'tel') input = `<input id="${id}" inputmode="tel" value="${esc(fone(v))}">`;
  else input = `<input id="${id}" value="${esc(v)}" ${f.list ? `list="${id}-l"` : ''} ${f.t === 'email' ? 'type="email" inputmode="email"' : ''}>${f.list ? `<datalist id="${id}-l">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<div class="field"><label>${f.l}</label>${input}${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</div>`;
}
cd.tg = k => { const el = $(`f-${k}`); const on = el.dataset.on !== '1'; el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on); };
function ler(fields) {
  const o = {};
  for (const f of fields) {
    const el = $(`f-${f.k}`);
    if (f.t === 'bool') o[f.k] = el.dataset.on === '1';
    else if (f.t === 'num') o[f.k] = el.value.trim() === '' ? null : r2(num(el.value));
    else if (f.t === 'int') o[f.k] = el.value.trim() === '' ? null : parseInt(el.value, 10);
    else if (f.t === 'tel') o[f.k] = digitos(el.value) || null;
    else o[f.k] = el.value.trim() || null;
  }
  return o;
}
function formModal(titulo, fields, obj, onSalvar, extra = '') {
  abrirModal(`<h3>${titulo}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    ${fields.map(f => campo(f, obj)).join('')}
    ${extra}
    <div class="mact"><button class="btn-go" id="cd-salvar">Salvar</button></div>`);
  $('cd-salvar').onclick = async () => {
    $('cd-salvar').disabled = true;
    try { await onSalvar(ler(fields)); } catch (e) { $('cd-salvar').disabled = false; }
  };
}
const add = (txt, fn) => `<div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="${fn}"><i class="ti ti-plus"></i> ${txt}</button></div>`;
const off = a => a ? '' : ' <span class="badge bgr">inativo</span>';
async function depois(msg) { fecharModal(); toast(msg); await carregarCadastros(); telaCadastros(); }

/* ============ produtos ============ */
const F_PROD = () => [
  { k: 'tipo', l: 'Tipo', t: 'select', opts: TIPOS_PRODUTO },
  { k: 'nome', l: 'Nome / modelo', t: 'text' },
  { k: 'colecao', l: 'Coleção', t: 'text', list: [...new Set(S.produtos.map(p => p.colecao).filter(Boolean))], hint: 'Ex.: Coleção 2027, Cápsula 01 · Bordados' },
  { k: 'preco', l: 'Preço de venda (R$)', t: 'num' },
  { k: 'custo', l: 'Custo de material (R$)', t: 'num', hint: 'Só administradoras veem o custo.' },
  { k: 'ativo', l: 'Disponível para venda', t: 'bool' },
];
function produtos() {
  const grupos = TIPOS_PRODUTO.map(([t, l]) => [l, S.produtos.filter(p => p.tipo === t)]).filter(([, l]) => l.length);
  $('cd-corpo').innerHTML = add('Novo produto', 'CP.cd.prod()') + (grupos.length ? grupos.map(([l, ps]) => `<div class="card"><div class="card-title">${l}</div>
    ${ps.map(p => `<div class="item click" onclick="CP.cd.prod('${p.id}')"><div class="im"><div class="in">${esc(p.nome)}${off(p.ativo)}</div>
      <div class="is">${esc(p.colecao || 'sem coleção')} · custo ${brl(p.custo)} · margem ${p.preco > 0 ? Math.round((p.preco - p.custo) / p.preco * 100) : 0}%</div></div>
      <div class="iv">${brl(p.preco)}</div></div>`).join('')}</div>`).join('') : '<div class="card"><div class="empty">Nenhum produto ainda.</div></div>');
}
cd.prod = id => {
  const p = id ? S.produtos.find(x => x.id === id) : { tipo: 'vestido', ativo: true };
  formModal(id ? 'Editar produto' : 'Novo produto', F_PROD(), p, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (o.preco === null) { toast('Informe o preço', true); throw 0; }
    const { custo, ...dados } = o;
    let pid = id;
    if (id) await q(sb.from('produtos').update(dados).eq('id', id));
    else pid = (await q(sb.from('produtos').insert(dados).select('id').single())).id;
    await q(sb.from('produto_custos').upsert({ produto_id: pid, custo: custo || 0, updated_at: new Date().toISOString() }));
    await depois('Produto salvo');
  });
};

/* ============ clientes ============ */
const F_CLI = [
  { k: 'nome', l: 'Nome', t: 'text' },
  { k: 'telefone', l: 'Telefone (WhatsApp)', t: 'tel' },
  { k: 'origem', l: 'Como conheceu', t: 'select', opts: ORIGENS_CLIENTE, vazio: 'Não informado' },
  { k: 'obs', l: 'Observações', t: 'textarea' },
];
function clientes() {
  $('cd-corpo').innerHTML = add('Nova cliente', 'CP.cd.cli()') +
    `<div class="sec" style="margin-bottom:10px"><input class="inp" placeholder="Buscar nome ou telefone" value="${esc(buscaCli)}" oninput="CP.cd.buscaCli(this.value)"></div>
    <div class="card" id="cd-cli"></div>`;
  listaCli();
}
function listaCli() {
  const t = semAcento(buscaCli), d = digitos(buscaCli);
  const l = S.clientes.filter(c => !buscaCli || semAcento(c.nome).includes(t) || (d.length >= 3 && digitos(c.telefone).includes(d)));
  $('cd-cli').innerHTML = `<div class="card-title">${l.length} cliente${l.length === 1 ? '' : 's'}</div>` +
    (l.slice(0, 200).map(c => `<div class="item click" onclick="CP.cl.historico('${c.id}')"><div class="im"><div class="in">${esc(c.nome)}</div>
      <div class="is">${esc(fone(c.telefone)) || 'sem telefone'}${c.cidade ? ' · ' + esc(c.cidade) : ''}${c.origem ? ' · ' + label(ORIGENS_CLIENTE, c.origem) : ''}${temEndereco(c) ? ' · <i class="ti ti-map-pin"></i>' : ''}</div></div>
      <i class="ti ti-chevron-right" style="color:var(--text3)"></i></div>`).join('') || '<div class="empty">Nenhuma cliente.</div>');
}
cd.buscaCli = v => { buscaCli = v; listaCli(); };
cd.cli = id => {
  const c = id ? S.clientes.find(x => x.id === id) : {};
  const extra = `<div class="card-title" style="margin-top:14px">Endereço para envio <span class="right" style="text-transform:none;letter-spacing:0">opcional</span></div>
    ${camposEndereco(c, 'cde')}
    ${id ? `<button class="btn-danger" style="margin-top:8px" onclick="CP.cd.apagarCli('${id}')">Excluir cliente</button>` : ''}`;
  formModal(id ? 'Editar cliente' : 'Nova cliente', F_CLI, c, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (o.telefone && o.telefone.length < 10) { toast('Telefone incompleto: use DDD + número', true); throw 0; }
    Object.assign(o, lerEndereco('cde'));
    let cid = id;
    if (id) await q(sb.from('clientes').update(o).eq('id', id));
    else cid = (await q(sb.from('clientes').insert(o).select('id').single())).id;
    fecharModal(); toast('Cliente salva');
    await carregarCadastros();
    if (S.tela === 'cadastros') telaCadastros();
    if (id) CP.cl.historico(cid);
  }, extra);
};
cd.apagarCli = async id => {
  if (!confirm('Excluir esta cliente? Só é possível se ela não tiver vendas.')) return;
  const { error } = await sb.from('clientes').delete().eq('id', id);
  if (error) return toast(/foreign key/i.test(error.message) ? 'Essa cliente tem vendas e não pode ser excluída.' : error.message, true);
  fecharModal(); toast('Cliente excluída');
  await carregarCadastros();
  if (S.tela === 'cadastros') telaCadastros();
};

/* ============ formas de pagamento e taxas ============ */
function pagamentos() {
  $('cd-corpo').innerHTML = `<div class="info" style="margin:0 16px 12px">Preencha a taxa da InfinitePay de cada forma e número de parcelas. Em cada venda o sistema desconta a taxa e lança na conta o valor que realmente entra. Se em alguma venda a InfinitePay cobrar diferente, ajuste a taxa no detalhe da venda.</div>` +
    add('Nova forma de pagamento', 'CP.cd.forma()') +
    `<div class="card">${S.formas.map(f => {
      const tx = Array.from({ length: f.max_parcelas }, (_, i) => S.taxas[`${f.id}|${i + 1}`] ?? 0);
      const resumo = f.tipo === 'credito_loja' ? 'Crédito das embaixadoras (não entra no caixa)'
        : `${tx.length > 1 ? `taxas de ${inputNum(Math.min(...tx))}% a ${inputNum(Math.max(...tx))}%` : `taxa ${inputNum(tx[0])}%`} · recebe ${f.prazo_dias ? `em ${f.prazo_dias} dias` : 'na hora'}${f.parcela_mensal && f.max_parcelas > 1 ? ', parcela por mês' : ''}`;
      return `<div class="item click" onclick="CP.cd.forma('${f.id}')"><div class="im"><div class="in">${esc(f.nome)}${off(f.ativo)}</div><div class="is">${resumo}</div></div><i class="ti ti-chevron-right" style="color:var(--text3)"></i></div>`;
    }).join('')}</div>`;
}
cd.forma = id => {
  const f = id ? S.formas.find(x => x.id === id) : { tipo: 'outro', max_parcelas: 1, prazo_dias: 0, parcela_mensal: false, ativo: true, ordem: 10 };
  const loja = f.tipo === 'credito_loja';
  const fields = [
    { k: 'nome', l: 'Nome', t: 'text' },
    ...(id ? [] : [{ k: 'tipo', l: 'Tipo', t: 'select', opts: [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['debito', 'Débito'], ['credito', 'Crédito'], ['outro', 'Outro']] }]),
    ...(loja ? [] : [
      { k: 'max_parcelas', l: 'Máximo de parcelas', t: 'int' },
      { k: 'prazo_dias', l: 'Dias até receber', t: 'int', hint: '0 = recebe na hora. Ex.: crédito sem antecipação = 30.' },
      { k: 'parcela_mensal', l: 'Parcelado: recebe uma parcela por mês', t: 'bool' },
      { k: 'conta_padrao_id', l: 'Conta padrão', t: 'select', opts: S.contas.filter(c => c.ativo).map(c => [c.id, c.nome]), vazio: 'Escolher na hora (lembra a última usada)', hint: 'Deixe sem conta padrão quando o mesmo meio pode cair em contas diferentes (ex.: Pix e cartão de cada CNPJ).' },
    ]),
    { k: 'ativo', l: 'Ativa', t: 'bool' },
  ];
  const taxas = loja ? '' : `<div class="card-title" style="margin-top:8px">Taxa por número de parcelas (%)</div>
    <table class="tx">${Array.from({ length: Math.max(1, f.max_parcelas) }, (_, i) => i + 1).map(n => `<tr><td>${n}x</td><td style="text-align:right"><input id="tx-${n}" inputmode="decimal" value="${inputNum(S.taxas[`${f.id}|${n}`] ?? 0)}"></td></tr>`).join('')}</table>
    <div class="hint" style="font-size:11px;color:var(--text3);margin-top:6px">Mudou o máximo de parcelas? Salve e abra de novo para preencher as novas taxas.</div>`;
  formModal(id ? 'Editar forma de pagamento' : 'Nova forma de pagamento', fields, f, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (!loja) o.max_parcelas = Math.min(12, Math.max(1, o.max_parcelas || 1));
    if (!loja) o.prazo_dias = Math.max(0, o.prazo_dias || 0);
    let fid = id;
    if (id) await q(sb.from('formas_pagamento').update(o).eq('id', id));
    else fid = (await q(sb.from('formas_pagamento').insert(o).select('id').single())).id;
    if (!loja) {
      const linhas = Array.from({ length: o.max_parcelas }, (_, i) => i + 1).map(n => ({ forma_id: fid, parcelas: n, taxa_pct: r2(num($(`tx-${n}`)?.value ?? 0)) }));
      await q(sb.from('forma_taxas').delete().eq('forma_id', fid).gt('parcelas', o.max_parcelas));
      await q(sb.from('forma_taxas').upsert(linhas));
    }
    await depois('Forma de pagamento salva');
  }, taxas);
};

/* ============ ações ============ */
const F_ACAO = [
  { k: 'nome', l: 'Nome', t: 'text' },
  { k: 'tipo', l: 'Tipo', t: 'select', opts: TIPOS_ACAO },
  { k: 'inicio', l: 'Início', t: 'date' },
  { k: 'fim', l: 'Fim', t: 'date' },
  { k: 'meta_vendas', l: 'Meta de vendas', t: 'int' },
  { k: 'desconto_padrao', l: 'Desconto padrão (%)', t: 'num', hint: 'Já vem preenchido ao escolher a ação na venda.' },
  { k: 'objetivo', l: 'Objetivo', t: 'textarea' },
  { k: 'usa_em_vendas', l: 'Aparece como origem de desconto nas vendas', t: 'bool' },
  { k: 'ativo', l: 'Ativa', t: 'bool' },
];
function acoes() {
  $('cd-corpo').innerHTML = `<div class="info" style="margin:0 16px 12px">As ações que aparecem nas vendas são as origens de desconto. Todo desconto fica ligado a uma delas. O planejamento completo de cada ação vem na fase de Marketing.</div>` +
    add('Nova ação', 'CP.cd.acao()') +
    `<div class="card">${S.acoes.map(a => `<div class="item click" onclick="CP.cd.acao('${a.id}')"><div class="im"><div class="in">${esc(a.nome)}${off(a.ativo)}</div>
      <div class="is">${label(TIPOS_ACAO, a.tipo)}${a.inicio ? ` · ${dataBR(a.inicio)}${a.fim ? ' a ' + dataBR(a.fim) : ''}` : ''}${a.usa_em_vendas ? ' · <span class="badge bp">desconto nas vendas</span>' : ''}</div></div></div>`).join('')}</div>`;
}
cd.acao = id => {
  const a = id ? S.acoes.find(x => x.id === id) : { tipo: 'campanha', ativo: true, usa_em_vendas: true };
  formModal(id ? 'Editar ação' : 'Nova ação', F_ACAO, a, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (id) await q(sb.from('acoes').update(o).eq('id', id));
    else await q(sb.from('acoes').insert(o));
    await depois('Ação salva');
  });
};

/* ============ embaixadoras ============ */
const F_EMB = [
  { k: 'nome', l: 'Nome', t: 'text' },
  { k: 'telefone', l: 'Telefone', t: 'tel' },
  { k: 'instagram', l: 'Instagram', t: 'text' },
  { k: 'credito_inicial', l: 'Crédito inicial (R$)', t: 'num' },
  { k: 'vendas_para_liberar', l: 'Vendas para liberar o crédito inicial', t: 'int' },
  { k: 'credito_por_venda', l: 'Crédito por venda (R$)', t: 'num' },
  { k: 'ativo', l: 'Ativa', t: 'bool' },
];
function embaixadoras() {
  $('cd-corpo').innerHTML = add('Nova embaixadora', 'CP.cd.emb()') +
    `<div class="card">${S.embaixadoras.length ? S.embaixadoras.map(e => `<div class="item click" onclick="CP.cd.emb('${e.id}')"><div class="im"><div class="in">${esc(e.nome)}${off(e.ativo)}</div>
      <div class="is">${e.vendas} venda${e.vendas == 1 ? '' : 's'} com cupom · ${Number(e.credito_inicial_liberado) > 0 ? 'crédito inicial liberado' : `faltam ${Math.max(0, e.vendas_para_liberar - e.vendas)} para liberar o inicial`}${Number(e.credito_usado) > 0 ? ` · usou ${brl(e.credito_usado)}` : ''}</div></div>
      <div class="iv g">${brl(e.credito_saldo)}<div class="is">saldo</div></div></div>`).join('') : '<div class="empty">Nenhuma embaixadora ainda.</div>'}</div>`;
}
cd.emb = id => {
  const e = id ? S.embaixadoras.find(x => x.id === id) : { credito_inicial: 350, credito_por_venda: 50, vendas_para_liberar: 3, ativo: true };
  formModal(id ? 'Editar embaixadora' : 'Nova embaixadora', F_EMB, e, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    o.credito_inicial = o.credito_inicial ?? 0; o.credito_por_venda = o.credito_por_venda ?? 0; o.vendas_para_liberar = o.vendas_para_liberar ?? 0;
    if (id) await q(sb.from('embaixadoras').update(o).eq('id', id));
    else await q(sb.from('embaixadoras').insert(o));
    await depois('Embaixadora salva');
  });
};

/* ============ grupos ============ */
const F_GRUPO = [
  { k: 'nome', l: 'Nome do grupo', t: 'text' },
  { k: 'tipo', l: 'Tipo', t: 'select', opts: TIPOS_GRUPO, vazio: 'Escolha…' },
  { k: 'lider_nome', l: 'Líder', t: 'text' },
  { k: 'lider_telefone', l: 'Telefone da líder', t: 'tel' },
  { k: 'prazo', l: 'Prazo para fechar pedidos', t: 'date' },
  { k: 'obs', l: 'Observações', t: 'textarea' },
  { k: 'ativo', l: 'Ativo', t: 'bool' },
];
function grupos() {
  $('cd-corpo').innerHTML = `<div class="info" style="margin:0 16px 12px">Faixas: 8 a 12 trajes 20% · 13 a 18 trajes 25% · 19 ou mais 30%. A faixa é calculada pelos vestidos já vendidos ao grupo.</div>` +
    add('Novo grupo', 'CP.cd.grupo()') +
    `<div class="card">${S.grupos.length ? S.grupos.map(g => `<div class="item click" onclick="CP.cd.grupo('${g.id}')"><div class="im"><div class="in">${esc(g.nome)}${off(g.ativo)}</div>
      <div class="is">${esc(g.lider_nome || 'sem líder')}${g.lider_telefone ? ' · ' + esc(fone(g.lider_telefone)) : ''} · ${g.vendas} venda${g.vendas == 1 ? '' : 's'}</div></div>
      <div class="iv">${g.trajes} trajes<div class="is">${g.faixa_desconto ? `faixa ${g.faixa_desconto}%` : 'abaixo de 8'}</div></div></div>`).join('') : '<div class="empty">Nenhum grupo ainda.</div>'}</div>`;
}
cd.grupo = id => {
  const g = id ? S.grupos.find(x => x.id === id) : { prazo: '2027-08-15', ativo: true };
  formModal(id ? 'Editar grupo' : 'Novo grupo', F_GRUPO, g, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (id) await q(sb.from('grupos').update(o).eq('id', id));
    else await q(sb.from('grupos').insert(o));
    await depois('Grupo salvo');
  });
};

/* ============ categorias do financeiro ============ */
const F_CAT = () => [
  { k: 'nome', l: 'Nome', t: 'text' },
  { k: 'tipo', l: 'Tipo', t: 'select', opts: [['saida', 'Saída (despesa)'], ['entrada', 'Entrada']] },
  { k: 'grupo', l: 'Grupo', t: 'text', list: [...new Set((S.categorias || []).map(c => c.grupo).filter(Boolean))], hint: 'Ex.: Pessoal, Estrutura, Marketing' },
  { k: 'entra_no_resultado', l: 'Entra no resultado do mês', t: 'bool' },
  { k: 'ativo', l: 'Ativa', t: 'bool' },
];
function categorias() {
  const bloco = (tipo, titulo) => `<div class="card"><div class="card-title">${titulo}</div>${S.categorias.filter(c => c.tipo === tipo).map(c => `<div class="item click" onclick="CP.cd.cat('${c.id}')"><div class="im"><div class="in">${esc(c.nome)}${off(c.ativo)}</div><div class="is">${esc(c.grupo || '')}${c.entra_no_resultado === false ? ' · <span class="badge bgr">fora do resultado</span>' : ''}</div></div></div>`).join('') || '<div class="empty">Nenhuma.</div>'}</div>`;
  $('cd-corpo').innerHTML = add('Nova categoria', 'CP.cd.cat()') + bloco('saida', 'Saídas') + bloco('entrada', 'Entradas');
}
cd.cat = id => {
  const c = id ? S.categorias.find(x => x.id === id) : { tipo: 'saida', ativo: true, entra_no_resultado: true };
  formModal(id ? 'Editar categoria' : 'Nova categoria', F_CAT(), c, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    if (id) await q(sb.from('categorias_fin').update(o).eq('id', id));
    else await q(sb.from('categorias_fin').insert(o));
    await depois('Categoria salva');
  });
};

/* ============ equipe ============ */
let MEMBROS = [];
async function equipe() {
  $('cd-corpo').innerHTML = `<div class="info" style="margin:0 16px 12px">Cadastre aqui o e-mail de quem pode usar o sistema. Depois a pessoa abre o app, toca em <b>Primeiro acesso</b> e cria a própria senha. Vendedora só lança e vê as próprias vendas; não vê custos nem cadastros. Ligando "Acesso ao Marketing", ela também usa a aba Marketing (sem orçamento e sem financeiro).</div>` +
    add('Adicionar pessoa', 'CP.cd.membro()') + `<div class="card" id="cd-eq"><div class="loading">Carregando…</div></div>`;
  MEMBROS = await q(sb.from('membros').select('*').order('nome'));
  $('cd-eq').innerHTML = MEMBROS.map(m => `<div class="item click" onclick="CP.cd.membro('${esc(m.email)}')"><div class="im"><div class="in">${esc(m.nome)}${off(m.ativo)}</div>
    <div class="is">${esc(m.email)}${Number(m.comissao_pct) > 0 ? ` · comissão ${inputNum(m.comissao_pct)}%` : ''}</div></div><span class="badge ${m.papel === 'admin' ? 'bp' : 'bb'}">${m.papel === 'admin' ? 'administradora' : m.marketing ? 'vendedora + marketing' : 'vendedora'}</span></div>`).join('');
}
cd.membro = email => {
  const m = email ? MEMBROS.find(x => x.email === email) : { papel: 'vendedora', ativo: true };
  const fields = [
    ...(email ? [] : [{ k: 'email', l: 'E-mail', t: 'email' }]),
    { k: 'nome', l: 'Nome', t: 'text' },
    { k: 'papel', l: 'Acesso', t: 'select', opts: [['vendedora', 'Vendedora'], ['admin', 'Administradora']] },
    { k: 'marketing', l: 'Acesso ao Marketing (para vendedora; administradora já tem)', t: 'bool' },
    { k: 'comissao_pct', l: 'Comissão sobre as vendas (%)', t: 'num', hint: 'Calculada sobre o valor das peças já com desconto, sem o frete. Deixe 0 para quem não recebe comissão.' },
    { k: 'ativo', l: 'Acesso liberado', t: 'bool' },
  ];
  formModal(email ? 'Editar acesso' : 'Adicionar pessoa', fields, m, async o => {
    if (!o.nome) { toast('Informe o nome', true); throw 0; }
    o.comissao_pct = Math.min(100, Math.max(0, o.comissao_pct || 0));
    if (email) {
      if (email === S.email && (o.papel !== 'admin' || !o.ativo)) { toast('Você não pode tirar o próprio acesso de administradora', true); throw 0; }
      await q(sb.from('membros').update(o).eq('email', email));
    } else {
      if (!o.email || !o.email.includes('@')) { toast('Informe um e-mail válido', true); throw 0; }
      o.email = o.email.toLowerCase();
      await q(sb.from('membros').insert(o));
    }
    fecharModal(); toast('Acesso salvo'); equipe();
  });
};
