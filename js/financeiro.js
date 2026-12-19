import { sb, META_ANO, META_CLIENTES_MES, TICKET_META, CANAIS, ORIGENS_CLIENTE } from './config.js?v=30';
import { $, esc, brl, num, r2, inputNum, hoje, dataBR, dataCurta, mesNome, somaMes, fimMes, toast, q, abrirModal, fecharModal, sw, label } from './ui.js?v=30';
import { S, CP, contaNome } from './state.js?v=30';

const fn = (CP.fn = {});
const F = { aba: 'resumo', mes: hoje().slice(0, 7), tipo: 'todos', ano: hoje().slice(0, 4) };
const ABAS = [['resumo', 'Resumo do mês'], ['contas', 'Contas e saldos'], ['lancamentos', 'Lançamentos'], ['pagar', 'A pagar e receber'], ['relatorios', 'Relatórios'], ['socias', 'Devolução às sócias']];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function telaFinanceiro() {
  $('view').innerHTML = `<div class="page-title">Financeiro</div>
    <div class="tabs">${ABAS.map(([k, l]) => `<button class="chip sm ${F.aba === k ? 'on' : ''}" onclick="CP.fn.aba('${k}')">${l}</button>`).join('')}</div>
    <div id="fn-corpo"><div class="loading">Carregando…</div></div>`;
  ({ resumo, contas, lancamentos, pagar, relatorios, socias })[F.aba]();
}
fn.aba = a => { F.aba = a; F.contaId = null; telaFinanceiro(); };
fn.mes = n => { F.mes = somaMes(F.mes, n); telaFinanceiro(); };
fn.ano = n => { F.ano = String(Number(F.ano) + n); telaFinanceiro(); };

const barraMes = () => `<div class="sec" style="display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:12px">
  <button class="iconbtn" onclick="CP.fn.mes(-1)"><i class="ti ti-chevron-left"></i></button>
  <b style="font-family:Lora,serif;font-size:16px;min-width:150px;text-align:center;text-transform:capitalize">${mesNome(F.mes)}</b>
  <button class="iconbtn" onclick="CP.fn.mes(1)"><i class="ti ti-chevron-right"></i></button></div>`;
const soma = (l, k = 'valor') => l.reduce((s, x) => s + Number(x[k] || 0), 0);
const noMes = (d, ym) => d && d.startsWith(ym);
const statusBadge = s => ({ pago: '<span class="badge bg">pago</span>', em_aberto: '<span class="badge ba">em aberto</span>', vencido: '<span class="badge br">vencido</span>', cancelado: '<span class="badge bgr">cancelado</span>' }[s] || '');

async function lancsEntre(ini, fim) {
  return q(sb.from('v_lancamentos').select('*').gte('data_vencimento', ini).lte('data_vencimento', fim).order('data_vencimento').range(0, 9999));
}

const selConta = (id, atual, vazio = 'Escolha a conta…') => `<select id="${id}"><option value="">${vazio}</option>${S.contas.filter(c => c.ativo || c.id === atual).map(c => `<option value="${c.id}" ${atual === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`;
const lembrar = (chave, v) => { try { v && localStorage.setItem(chave, v); } catch (e) {} };
const lembrado = chave => { try { const v = localStorage.getItem(chave); return S.contas.some(c => c.id === v && c.ativo) ? v : ''; } catch (e) { return ''; } };

/* ============ resumo do mês ============ */
async function resumo() {
  const ini = F.mes + '-01', fim = fimMes(F.mes);
  // pega um mês antes e depois para pegar o que venceu num mês e foi pago em outro
  const [lancs, vendas, vencidas, membros] = await Promise.all([
    lancsEntre(somaMes(F.mes, -2) + '-01', fimMes(somaMes(F.mes, 2))),
    q(sb.from('v_vendas').select('id,total,taxas,cliente_id,cancelada,vendedor_email,frete_cobrado').gte('data', ini).lte('data', fim).range(0, 9999)),
    q(sb.from('v_lancamentos').select('id,valor').eq('tipo', 'saida').eq('status', 'em_aberto').lt('data_vencimento', hoje()).range(0, 9999)),
    q(sb.from('membros').select('email,nome,comissao_pct').gt('comissao_pct', 0).range(0, 99)),
  ]);
  const ok = lancs.filter(l => l.status_efetivo !== 'cancelado');
  const recebido = soma(ok.filter(l => l.tipo === 'entrada' && l.status_efetivo === 'pago' && noMes(l.data_efetiva, F.mes)));
  const pagoMes = soma(ok.filter(l => l.tipo === 'saida' && l.status_efetivo === 'pago' && noMes(l.data_efetiva, F.mes)));
  const aReceber = soma(ok.filter(l => l.tipo === 'entrada' && l.status_efetivo !== 'pago' && noMes(l.data_vencimento, F.mes)));
  const aPagar = soma(ok.filter(l => l.tipo === 'saida' && l.status_efetivo !== 'pago' && noMes(l.data_vencimento, F.mes)));

  const vs = vendas.filter(v => !v.cancelada);
  const fat = soma(vs, 'total'), taxas = soma(vs, 'taxas');
  const despMes = ok.filter(l => l.tipo === 'saida' && l.entra_no_resultado && noMes(l.data_vencimento, F.mes));
  const foraResultado = soma(ok.filter(l => l.tipo === 'saida' && !l.entra_no_resultado && l.status_efetivo === 'pago' && noMes(l.data_efetiva, F.mes)));
  const porGrupo = {};
  despMes.forEach(l => { const g = l.categoria_nome || 'Sem categoria'; porGrupo[g] = (porGrupo[g] || 0) + Number(l.valor); });
  const totDesp = soma(despMes);
  const resultado = fat - taxas - totDesp;
  const outrasEntradas = soma(ok.filter(l => l.tipo === 'entrada' && l.origem === 'manual' && l.entra_no_resultado && noMes(l.data_vencimento, F.mes)));

  $('fn-corpo').innerHTML = barraMes() + `
    ${vencidas.length ? `<div class="sec"><div class="warn" style="cursor:pointer" onclick="CP.fn.aba('pagar')"><b>${vencidas.length} conta${vencidas.length === 1 ? '' : 's'} vencida${vencidas.length === 1 ? '' : 's'}</b> · ${brl(soma(vencidas))}. Toque para ver.</div></div>` : ''}
    <div class="card">
      <div class="card-title"><i class="ti ti-wallet"></i> Caixa do mês</div>
      <div class="metrics" style="margin:0">
        <div class="metric mg"><div class="ml">Entrou</div><div class="mv">${brl(recebido)}</div></div>
        <div class="metric mp"><div class="ml">Saiu</div><div class="mv">${brl(pagoMes)}</div></div>
        <div class="metric mb"><div class="ml">Saldo</div><div class="mv">${brl(recebido - pagoMes)}</div></div>
      </div>
      ${foraResultado ? `<div class="row" style="margin-top:10px"><span class="muted">Saiu para devolução às sócias (fora do resultado)</span><span>${brl(foraResultado)}</span></div>` : ''}
      ${aReceber || aPagar ? `<div class="row" style="margin-top:10px"><span class="muted">Ainda a receber neste mês</span><span>${brl(aReceber)}</span></div>
      <div class="row"><span class="muted">Ainda a pagar neste mês</span><span>${brl(aPagar)}</span></div>` : ''}
    </div>
    <div class="card">
      <div class="card-title"><i class="ti ti-report-money"></i> Resultado do mês</div>
      <div class="row"><span>Vendas (${new Set(vs.map(v => v.cliente_id)).size} clientes)</span><span>${brl(fat)}</span></div>
      ${outrasEntradas ? `<div class="row"><span>Outras entradas</span><span>${brl(outrasEntradas)}</span></div>` : ''}
      <div class="row"><span class="muted">(−) Taxas de cartão</span><span>− ${brl(taxas)}</span></div>
      ${Object.entries(porGrupo).sort((a, b) => b[1] - a[1]).map(([g, v]) => `<div class="row"><span class="muted">(−) ${esc(g)}</span><span>− ${brl(v)}</span></div>`).join('')}
      <div class="row tot"><span>Resultado</span><span style="color:var(--${resultado + outrasEntradas >= 0 ? 'c2' : 'c5'})">${brl(resultado + outrasEntradas)}</span></div>
      <div class="is" style="margin-top:8px">Vendas pela data da venda; despesas pela data de vencimento. Impostos entram quando você lança a guia do Simples (estimativa: ${brl(fat * 0.06)} a 6%).</div>
    </div>
    ${cardComissoes(membros, vs, ok)}
    <div class="sec" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button class="btn-sec" onclick="CP.fn.novo('saida')"><i class="ti ti-minus"></i> Nova despesa</button>
      <button class="btn-sec" onclick="CP.fn.novo('entrada')"><i class="ti ti-plus"></i> Outra entrada</button>
    </div>`;
}

/* ============ comissões ============ */
// base = valor das peças já com desconto, sem o frete
export const baseComissao = v => Number(v.total) - Number(v.frete_cobrado || 0);
const descComissao = (nome, ym) => `Comissão ${nome} · ${mesNome(ym)}`;
let COM = [];
function cardComissoes(membros, vs, lancs) {
  COM = membros.map(m => {
    const minhas = vs.filter(v => (v.vendedor_email || '').toLowerCase() === m.email.toLowerCase());
    const base = r2(minhas.reduce((s, v) => s + baseComissao(v), 0));
    const valor = r2(base * Number(m.comissao_pct) / 100);
    const lancada = lancs.find(l => l.tipo === 'saida' && l.descricao === descComissao(m.nome, F.mes));
    return { ...m, n: minhas.length, base, valor, lancada };
  });
  if (!COM.length) return '';
  return `<div class="card">
    <div class="card-title"><i class="ti ti-user-star"></i> Comissões do mês</div>
    ${COM.map((c, i) => `<div style="padding:8px 0;border-bottom:1px solid var(--border)">
      <div class="row" style="padding:0"><b>${esc(c.nome)}</b><b>${brl(c.valor)}</b></div>
      <div class="is">${c.n} venda${c.n === 1 ? '' : 's'} · base ${brl(c.base)} × ${inputNum(c.comissao_pct)}%</div>
      ${c.lancada ? `<div class="is" style="color:var(--c2);margin-top:4px"><i class="ti ti-check"></i> Lançada no financeiro (${c.lancada.status_efetivo === 'pago' ? 'paga' : 'a pagar em ' + dataBR(c.lancada.data_vencimento)})</div>`
        : c.valor > 0 ? `<button class="btn-link" onclick="CP.fn.lancarComissao(${i})">Lançar como conta a pagar</button>` : ''}
    </div>`).join('')}
    <div class="is" style="margin-top:8px">Base: valor das peças com desconto, sem frete, das vendas feitas no mês (pela data da venda). O percentual de cada pessoa fica em Cadastros › Equipe.</div>
  </div>`;
}
fn.lancarComissao = async i => {
  const c = COM[i];
  const cat = S.categorias.find(x => x.nome === 'Comissões')?.id || null;
  const venc = somaMes(F.mes, 1) + '-05';
  if (!confirm(`Lançar ${brl(c.valor)} de comissão para ${c.nome}, a pagar em ${dataBR(venc)}?`)) return;
  await q(sb.from('lancamentos').insert({ tipo: 'saida', origem: 'manual', descricao: descComissao(c.nome, F.mes), categoria_id: cat, valor: c.valor, data_vencimento: venc, status: 'em_aberto' }));
  toast('Comissão lançada em A pagar'); telaFinanceiro();
};

/* ============ lançamentos do mês ============ */
async function lancamentos() {
  const lancs = await lancsEntre(F.mes + '-01', fimMes(F.mes));
  const l = lancs.filter(x => F.tipo === 'todos' || x.tipo === F.tipo);
  const ent = soma(lancs.filter(x => x.tipo === 'entrada' && x.status_efetivo !== 'cancelado'));
  const sai = soma(lancs.filter(x => x.tipo === 'saida' && x.status_efetivo !== 'cancelado'));
  const porDia = {};
  l.forEach(x => (porDia[x.data_vencimento] = porDia[x.data_vencimento] || []).push(x));
  $('fn-corpo').innerHTML = barraMes() + `
    <div class="metrics" style="grid-template-columns:1fr 1fr">
      <div class="metric mg"><div class="ml">Entradas do mês</div><div class="mv">${brl(ent)}</div></div>
      <div class="metric mp"><div class="ml">Saídas do mês</div><div class="mv">${brl(sai)}</div></div></div>
    <div class="tabs">
      ${[['todos', 'Todos'], ['entrada', 'Entradas'], ['saida', 'Saídas']].map(([k, t]) => `<button class="chip sm ${F.tipo === k ? 'on' : ''}" onclick="CP.fn.tipo('${k}')">${t}</button>`).join('')}
    </div>
    <div class="sec" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
      <button class="btn-sec" onclick="CP.fn.novo('saida')"><i class="ti ti-minus"></i> Nova despesa</button>
      <button class="btn-sec" onclick="CP.fn.novo('entrada')"><i class="ti ti-plus"></i> Outra entrada</button>
    </div>
    <div class="card">${Object.keys(porDia).length ? Object.entries(porDia).map(([d, xs]) => `<div class="is" style="text-transform:uppercase;letter-spacing:.5px;padding:8px 0 2px">${dataBR(d)}</div>${xs.map(linhaLanc).join('')}`).join('') : '<div class="empty">Nenhum lançamento neste mês.</div>'}</div>
    <div class="is" style="padding:0 20px">Lançamentos pela data de vencimento. Entradas de vendas no cartão aparecem no mês em que o dinheiro cai.</div>`;
}
fn.tipo = t => { F.tipo = t; lancamentos(); };

function linhaLanc(l) {
  const ent = l.tipo === 'entrada';
  return `<div class="item click" onclick="CP.fn.abrir('${l.id}')"><div class="im"><div class="in">${esc(l.descricao)}</div>
    <div class="is">${esc(l.categoria_nome || 'Sem categoria')}${l.acao_nome ? ' · ' + esc(l.acao_nome) : ''}${l.conta_nome ? ' · ' + esc(l.conta_nome) : ''} · ${statusBadge(l.status_efetivo)}</div></div>
    <div class="iv ${ent ? 'g' : 'r'}" ${l.status_efetivo === 'cancelado' ? 'style="text-decoration:line-through;opacity:.5"' : ''}>${ent ? '' : '− '}${brl(l.valor)}</div></div>`;
}

/* ============ a pagar e a receber ============ */
async function pagar() {
  const [abertas, receber] = await Promise.all([
    q(sb.from('v_lancamentos').select('*').eq('tipo', 'saida').eq('status', 'em_aberto').order('data_vencimento').range(0, 9999)),
    q(sb.from('v_lancamentos').select('*').eq('tipo', 'entrada').eq('status', 'em_aberto').gt('data_vencimento', hoje()).order('data_vencimento').range(0, 9999)),
  ]);
  const venc = abertas.filter(l => l.status_efetivo === 'vencido');
  const prox = abertas.filter(l => l.status_efetivo !== 'vencido');
  const porMes = {};
  receber.forEach(l => { const m = l.data_vencimento.slice(0, 7); porMes[m] = (porMes[m] || 0) + Number(l.valor); });
  const linhaPagar = l => `<div class="item"><div class="im click" onclick="CP.fn.abrir('${l.id}')" style="cursor:pointer"><div class="in">${esc(l.descricao)}</div>
      <div class="is">${dataBR(l.data_vencimento)} · ${esc(l.categoria_nome || 'Sem categoria')}</div></div>
      <div class="iv r">${brl(l.valor)}</div>
      <button class="chip sm" onclick="CP.fn.pagarRapido('${l.id}')">Pagar</button></div>`;
  $('fn-corpo').innerHTML = `
    <div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="CP.fn.novo('saida')"><i class="ti ti-plus"></i> Nova conta a pagar</button></div>
    ${venc.length ? `<div class="card" style="border-color:var(--c5)"><div class="card-title" style="color:var(--c5)"><i class="ti ti-alert-triangle"></i> Vencidas <span class="right">${brl(soma(venc))}</span></div>${venc.map(linhaPagar).join('')}</div>` : ''}
    <div class="card"><div class="card-title"><i class="ti ti-calendar-due"></i> A pagar <span class="right">${brl(soma(prox))}</span></div>
      ${prox.length ? prox.map(linhaPagar).join('') : '<div class="empty">Nenhuma conta em aberto.</div>'}</div>
    <div class="card"><div class="card-title"><i class="ti ti-cash"></i> A receber (cartão e outras) <span class="right">${brl(soma(receber))}</span></div>
      ${Object.keys(porMes).length ? Object.entries(porMes).map(([m, v]) => `<div class="row"><span style="text-transform:capitalize">${mesNome(m)}</span><span>${brl(v)}</span></div>`).join('') : '<div class="empty">Nada a receber.</div>'}
      <div class="is" style="margin-top:8px">Saldo em aberto de vendas (Pix parcelado, grupos) fica em Vendas → Com saldo em aberto.</div></div>`;
}
fn.pagarRapido = async id => {
  const l = await q(sb.from('v_lancamentos').select('*').eq('id', id).single());
  abrirModal(`<h3>Pagar conta<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="card" style="margin:0 0 10px"><div class="in">${esc(l.descricao)}</div><div class="row"><span class="muted">Valor</span><b>${brl(l.valor)}</b></div></div>
    <div class="r2"><div class="field"><label>Data do pagamento</label><input id="pr-data" type="date" value="${hoje()}"></div>
    <div class="field"><label>Saiu de</label>${selConta('pr-conta', l.conta_id || lembrado('cp-conta-saida'))}</div></div>
    <div class="mact"><button class="btn-go" onclick="CP.fn.pagarOk('${id}')">Confirmar pagamento</button></div>`);
};
fn.pagarOk = async id => {
  const conta = $('pr-conta').value;
  if (!conta) return toast('Escolha de qual conta saiu', true);
  await q(sb.from('lancamentos').update({ status: 'pago', data_pagamento: $('pr-data').value || hoje(), conta_id: conta }).eq('id', id));
  lembrar('cp-conta-saida', conta);
  fecharModal(); toast('Conta paga'); telaFinanceiro();
};

/* ============ formulário de lançamento ============ */
const cats = tipo => (S.categorias || []).filter(c => c.tipo === tipo && c.ativo);
fn.novo = tipo => form({ tipo, data_vencimento: hoje(), status: tipo === 'entrada' ? 'pago' : 'em_aberto' });

fn.abrir = async id => {
  const l = (await q(sb.from('v_lancamentos').select('*').eq('id', id).single()));
  if (l.origem !== 'manual') {
    abrirModal(`<h3>${esc(l.descricao)}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
      <div class="card" style="margin:0 0 10px">
        <div class="row"><span class="muted">Valor</span><b>${brl(l.valor)}</b></div>
        ${l.valor_bruto && Number(l.valor_bruto) !== Number(l.valor) ? `<div class="row"><span class="muted">Valor bruto (antes da taxa)</span><span>${brl(l.valor_bruto)}</span></div>` : ''}
        <div class="row"><span class="muted">Data</span><span>${dataBR(l.data_vencimento)}</span></div>
        <div class="row"><span class="muted">Situação</span><span>${statusBadge(l.status_efetivo)}</span></div>
      </div>
      <div class="info">Lançamento criado automaticamente pela venda #${l.venda_numero}. Para mudar, edite o pagamento ou a venda.</div>
      <div class="mact"><button class="btn-sec" onclick="CP.fecharModal();CP.vd.abrir('${l.venda_id}')">Abrir venda #${l.venda_numero}</button></div>`);
    return;
  }
  form(l);
};

function form(l) {
  const novo = !l.id;
  const ent = l.tipo === 'entrada';
  const pago = l.status === 'pago';
  abrirModal(`<h3>${novo ? (ent ? 'Nova entrada' : 'Nova despesa') : 'Editar lançamento'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Descrição</label><input id="lf-desc" value="${esc(l.descricao)}" placeholder="${ent ? 'Ex.: Aluguel de traje' : 'Ex.: Tecido loja X'}"></div>
    <div class="r2">
      <div class="field"><label>${novo ? 'Valor total' : 'Valor'} (R$)</label><input id="lf-valor" inputmode="decimal" value="${inputNum(l.valor)}"></div>
      <div class="field"><label>${pago && !novo ? 'Vencimento' : 'Vencimento'}</label><input id="lf-venc" type="date" value="${l.data_vencimento}"></div>
    </div>
    <div class="field"><label>Categoria</label><select id="lf-cat"><option value="">Sem categoria</option>${cats(l.tipo).map(c => `<option value="${c.id}" ${l.categoria_id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
    <div class="field"><label>Ação de marketing (opcional)</label><select id="lf-acao"><option value="">Nenhuma</option>${S.acoes.map(a => `<option value="${a.id}" ${l.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select>
      <span class="hint">Ligue gastos de marketing à ação para ver quanto cada ação custou e vendeu.</span></div>
    <div class="toggle" onclick="CP.fn.tgPago()"><span>${ent ? 'Já recebi' : 'Já paguei'}</span><span id="lf-pago" data-on="${pago ? 1 : 0}">${sw(pago)}</span></div>
    <div class="field" id="lf-dpag-w" style="${pago ? '' : 'display:none'}"><label>${ent ? 'Data do recebimento' : 'Data do pagamento'}</label><input id="lf-dpag" type="date" value="${l.data_pagamento || l.data_vencimento || hoje()}"></div>
    <div class="field"><label>${ent ? 'Entrou em' : 'Sai de'}</label>${selConta('lf-conta', l.conta_id || (novo ? lembrado(ent ? 'cp-conta-entrada' : 'cp-conta-saida') : ''), novo ? 'Escolha a conta…' : 'Sem conta')}<span class="hint">Obrigatório quando já está pago. Em aberto, pode escolher na hora de pagar.</span></div>
    ${novo ? `<div class="field"><label>Repetir</label><select id="lf-rep" onchange="CP.fn.rep()">
        <option value="nao">Não repete</option><option value="parc">Parcelado (divide o valor)</option><option value="mensal">Todo mês (mesmo valor)</option></select></div>
      <div class="field" id="lf-n-w" style="display:none"><label id="lf-n-l">Número de parcelas</label><input id="lf-n" inputmode="numeric" value="2"></div>` : ''}
    <div class="field"><label>Observação</label><input id="lf-obs" value="${esc(l.obs)}"></div>
    <div class="mact">
      <button class="btn-go" id="lf-salvar" onclick="CP.fn.salvar('${l.id || ''}','${l.tipo}','${l.grupo || ''}')">Salvar</button>
      ${!novo ? `<button class="btn-danger" onclick="CP.fn.excluir('${l.id}','${l.grupo || ''}')">Excluir</button>` : ''}
    </div>`);
}
fn.tgPago = () => {
  const el = $('lf-pago'); const on = el.dataset.on !== '1';
  el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on);
  $('lf-dpag-w').style.display = on ? '' : 'none';
};
fn.rep = () => {
  const v = $('lf-rep').value;
  $('lf-n-w').style.display = v === 'nao' ? 'none' : '';
  $('lf-n-l').textContent = v === 'parc' ? 'Número de parcelas' : 'Quantos meses';
};
const somaDiasMes = (data, n) => {
  // mesmo dia em meses seguintes (ajusta para o último dia quando o mês é menor)
  const ym = somaMes(data.slice(0, 7), n);
  const ult = Number(fimMes(ym).slice(8));
  return `${ym}-${String(Math.min(Number(data.slice(8)), ult)).padStart(2, '0')}`;
};
fn.salvar = async (id, tipo, grupo) => {
  const desc = $('lf-desc').value.trim();
  const valor = r2(num($('lf-valor').value));
  const venc = $('lf-venc').value;
  if (!desc) return toast('Informe a descrição', true);
  if (valor <= 0) return toast('Informe o valor', true);
  if (!venc) return toast('Informe o vencimento', true);
  const pago = $('lf-pago').dataset.on === '1';
  const conta = $('lf-conta').value || null;
  if (pago && !conta) return toast(tipo === 'entrada' ? 'Escolha em qual conta entrou' : 'Escolha de qual conta saiu', true);
  lembrar(tipo === 'entrada' ? 'cp-conta-entrada' : 'cp-conta-saida', conta);
  const base = {
    conta_id: conta,
    tipo, origem: 'manual', descricao: desc,
    categoria_id: $('lf-cat').value || null, acao_id: $('lf-acao').value || null,
    status: pago ? 'pago' : 'em_aberto', data_pagamento: pago ? ($('lf-dpag').value || venc) : null,
    obs: $('lf-obs').value.trim() || null,
  };
  $('lf-salvar').disabled = true;
  try {
    if (id) {
      await q(sb.from('lancamentos').update({ ...base, valor, data_vencimento: venc }).eq('id', id));
    } else {
      const rep = $('lf-rep').value;
      const n = rep === 'nao' ? 1 : Math.min(60, Math.max(1, parseInt($('lf-n').value, 10) || 1));
      const g = n > 1 ? crypto.randomUUID() : null;
      const linhas = [];
      let acum = 0;
      for (let i = 0; i < n; i++) {
        let v = valor;
        if (rep === 'parc') { v = i < n - 1 ? r2(valor / n) : r2(valor - acum); acum = r2(acum + v); }
        const d = somaDiasMes(venc, i);
        linhas.push({
          ...base, valor: v, data_vencimento: d, grupo: g,
          descricao: n > 1 ? `${desc} (${i + 1}/${n})` : desc,
          // só a primeira fica paga; as próximas ficam em aberto
          status: i === 0 ? base.status : 'em_aberto', data_pagamento: i === 0 ? base.data_pagamento : null,
        });
      }
      await q(sb.from('lancamentos').insert(linhas));
    }
    fecharModal(); toast('Lançamento salvo'); telaFinanceiro();
  } catch (e) { $('lf-salvar').disabled = false; }
};
fn.excluir = async (id, grupo) => {
  if (grupo) {
    const todos = confirm('Este lançamento faz parte de uma série. OK = excluir este e os próximos em aberto da série. Cancelar = escolher só este.');
    if (todos) {
      const l = await q(sb.from('lancamentos').select('data_vencimento').eq('id', id).single());
      await q(sb.from('lancamentos').delete().eq('grupo', grupo).gte('data_vencimento', l.data_vencimento).neq('status', 'pago'));
      await q(sb.from('lancamentos').delete().eq('id', id));
      fecharModal(); toast('Lançamentos excluídos'); return telaFinanceiro();
    }
  }
  if (!confirm('Excluir este lançamento?')) return;
  await q(sb.from('lancamentos').delete().eq('id', id));
  fecharModal(); toast('Lançamento excluído'); telaFinanceiro();
};

/* ============ relatórios do ano ============ */
async function relatorios() {
  const ano = F.ano;
  const [vendas, margem, lancs, pags] = await Promise.all([
    q(sb.from('v_vendas').select('id,data,total,taxas,desconto_valor,acao_id,cliente_id,cancelada,frete_custo,embalagem_custo').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).range(0, 9999)),
    q(sb.from('v_vendas_margem').select('id,custo_pecas,cancelada,data').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).range(0, 9999)),
    lancsEntre(`${Number(ano) - 1}-11-01`, `${Number(ano) + 1}-02-28`),
    q(sb.from('pagamentos').select('valor,data,conta_id,forma_tipo,vendas!inner(cancelada)').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).range(0, 9999)),
  ]);
  const titularDe = id => S.contas.find(c => c.id === id)?.titular || 'Sem conta';
  const pagsOk = pags.filter(p => !p.vendas?.cancelada && p.forma_tipo !== 'credito_loja');
  const titulares = [...new Set(pagsOk.map(p => titularDe(p.conta_id)))].sort();
  const vs = vendas.filter(v => !v.cancelada);
  const ls = lancs.filter(l => l.status_efetivo !== 'cancelado');
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);

  // meta x realizado
  const linhasMeta = meses.map((m, i) => {
    const vm = vs.filter(v => v.data.startsWith(m));
    const fat = soma(vm, 'total'), cli = new Set(vm.map(v => v.cliente_id)).size;
    const metaCli = META_CLIENTES_MES[m] || 0;
    return { m: MES_CURTO[i], fat, cli, meta: metaCli * TICKET_META, metaCli };
  });
  const fatAno = soma(vs, 'total'), metaAno = META_ANO[ano] || 0;
  const maxFat = Math.max(1, ...linhasMeta.map(l => Math.max(l.fat, l.meta)));

  // fluxo de caixa
  let acum = 0;
  const fluxo = meses.map((m, i) => {
    const e = soma(ls.filter(l => l.tipo === 'entrada' && l.status_efetivo === 'pago' && noMes(l.data_efetiva, m)));
    const s = soma(ls.filter(l => l.tipo === 'saida' && l.status_efetivo === 'pago' && noMes(l.data_efetiva, m)));
    acum += e - s;
    return { m: MES_CURTO[i], e, s, saldo: e - s, acum };
  });

  // despesas por categoria
  const despAno = ls.filter(l => l.tipo === 'saida' && l.entra_no_resultado && noMes(l.data_vencimento, ano));
  const foraAno = soma(ls.filter(l => l.tipo === 'saida' && !l.entra_no_resultado && l.status_efetivo === 'pago' && noMes(l.data_efetiva, ano)));
  const porCat = {};
  despAno.forEach(l => { const c = l.categoria_nome || 'Sem categoria'; porCat[c] = (porCat[c] || 0) + Number(l.valor); });
  const totDesp = soma(despAno);

  // margem das vendas
  const custoPecas = soma(margem.filter(m => !m.cancelada), 'custo_pecas');
  const taxas = soma(vs, 'taxas');
  const envio = vs.reduce((s, v) => s + Number(v.frete_custo) + Number(v.embalagem_custo), 0);
  const descontos = soma(vs, 'desconto_valor');

  // por ação
  const porAcao = S.acoes.map(a => {
    const va = vs.filter(v => v.acao_id === a.id);
    const gastos = soma(ls.filter(l => l.tipo === 'saida' && l.acao_id === a.id && noMes(l.data_vencimento, ano)));
    return { a, n: va.length, fat: soma(va, 'total'), desc: soma(va, 'desconto_valor'), gastos };
  }).filter(x => x.n || x.gastos);

  const td = 'style="text-align:right;padding:6px 4px"';
  $('fn-corpo').innerHTML = `
    <div class="sec" style="display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:12px">
      <button class="iconbtn" onclick="CP.fn.ano(-1)"><i class="ti ti-chevron-left"></i></button>
      <b style="font-family:Lora,serif;font-size:16px;min-width:80px;text-align:center">${ano}</b>
      <button class="iconbtn" onclick="CP.fn.ano(1)"><i class="ti ti-chevron-right"></i></button></div>

    <div class="card">
      <div class="card-title"><i class="ti ti-target"></i> Meta × realizado ${metaAno ? `<span class="right">${brl(fatAno)} de ${brl(metaAno)}</span>` : ''}</div>
      ${metaAno ? `<div class="prog" style="margin-bottom:12px"><div class="pf" style="width:${Math.min(100, fatAno / metaAno * 100)}%"></div></div>` : ''}
      ${linhasMeta.map(l => `<div style="display:grid;grid-template-columns:34px 1fr 92px;gap:8px;align-items:center;padding:4px 0;font-size:13px">
        <span class="muted" style="color:var(--text2)">${l.m}</span>
        <div style="position:relative;height:14px;background:var(--surface2);border-radius:7px;overflow:hidden">
          <div style="position:absolute;inset:0 auto 0 0;width:${l.fat / maxFat * 100}%;background:var(--c1);border-radius:7px"></div>
          ${l.meta ? `<div style="position:absolute;top:0;bottom:0;left:${l.meta / maxFat * 100}%;width:2px;background:var(--text)"></div>` : ''}
        </div>
        <span style="text-align:right">${brl(l.fat)}</span></div>
        ${l.metaCli ? `<div class="is" style="margin:-2px 0 4px 42px">${l.cli} de ${l.metaCli} clientes · meta ${brl(l.meta)}</div>` : ''}`).join('')}
      <div class="is" style="margin-top:6px">Barra = faturado no mês · traço = meta do plano (clientes × ${brl(TICKET_META)}).</div>
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-chart-arrows"></i> Margem das vendas</div>
      <div class="row"><span>Vendas</span><span>${brl(fatAno)}</span></div>
      <div class="row"><span class="muted">Descontos já concedidos (informativo)</span><span class="muted">${brl(descontos)}</span></div>
      <div class="row"><span class="muted">(−) Taxas de cartão</span><span>− ${brl(taxas)}</span></div>
      <div class="row"><span class="muted">(−) Custo das peças vendidas</span><span>− ${brl(custoPecas)}</span></div>
      <div class="row"><span class="muted">(−) Frete</span><span>− ${brl(envio)}</span></div>
      <div class="row tot"><span>Margem de contribuição</span><span>${brl(fatAno - taxas - custoPecas - envio)}</span></div>
      <div class="is" style="margin-top:6px">${fatAno ? `${Math.round((fatAno - taxas - custoPecas - envio) / fatAno * 100)}% das vendas sobram para pagar costureira, custos fixos, marketing, impostos e pró-labore.` : ''}</div>
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-building-bank"></i> Vendas recebidas por titular</div>
      ${pagsOk.length ? `<table class="tx" style="font-size:13px"><tr style="color:var(--text2)"><td>Mês</td>${titulares.map(t => `<td ${td}>${esc(t)}</td>`).join('')}</tr>
        ${meses.map((m, i) => { const pm = pagsOk.filter(p => p.data.startsWith(m)); return pm.length ? `<tr><td>${MES_CURTO[i]}</td>${titulares.map(t => `<td ${td}>${brl(soma(pm.filter(p => titularDe(p.conta_id) === t), 'valor'))}</td>`).join('')}</tr>` : ''; }).join('')}
        <tr><td><b>Ano</b></td>${titulares.map(t => `<td ${td}><b>${brl(soma(pagsOk.filter(p => titularDe(p.conta_id) === t), 'valor'))}</b></td>`).join('')}</tr></table>
        <div class="is" style="margin-top:6px">Valor pago pelas clientes (antes da taxa), pela data do pagamento e pelo titular da conta onde entrou.</div>`
        : '<div class="empty">Nenhum pagamento de venda neste ano.</div>'}
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-arrows-exchange"></i> Fluxo de caixa (realizado)</div>
      <table class="tx" style="font-size:13px"><tr style="color:var(--text2)"><td>Mês</td><td ${td}>Entrou</td><td ${td}>Saiu</td><td ${td}>Acumulado</td></tr>
      ${fluxo.map(f => `<tr><td>${f.m}</td><td ${td}>${brl(f.e)}</td><td ${td}>${brl(f.s)}</td><td ${td}><b style="color:var(--${f.acum >= 0 ? 'c2' : 'c5'})">${brl(f.acum)}</b></td></tr>`).join('')}</table>
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-chart-pie"></i> Despesas por categoria <span class="right">${brl(totDesp)}</span></div>
      ${Object.keys(porCat).length ? Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div style="padding:5px 0">
        <div class="row" style="padding:0"><span>${esc(c)}</span><span>${brl(v)}</span></div>
        <div class="prog" style="height:6px;margin-top:4px"><div class="pf" style="width:${v / totDesp * 100}%"></div></div></div>`).join('') : '<div class="empty">Nenhuma despesa lançada neste ano.</div>'}
      ${foraAno ? `<div class="row" style="border-top:1px solid var(--border);margin-top:8px;padding-top:8px"><span class="muted">Fora do resultado: devoluções às sócias</span><span class="muted">${brl(foraAno)}</span></div>` : ''}
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-speakerphone"></i> Resultado por ação</div>
      ${porAcao.length ? porAcao.map(x => `<div style="padding:8px 0;border-bottom:1px solid var(--border)">
        <div class="in">${esc(x.a.nome)}</div>
        <div class="row" style="padding:2px 0"><span class="muted">${x.n} venda${x.n === 1 ? '' : 's'}</span><span>${brl(x.fat)}</span></div>
        <div class="row" style="padding:2px 0"><span class="muted">Descontos concedidos</span><span>${brl(x.desc)}</span></div>
        <div class="row" style="padding:2px 0"><span class="muted">Gastos lançados na ação</span><span>${brl(x.gastos)}</span></div>
        ${x.gastos + x.desc > 0 ? `<div class="is">Cada R$ 1 investido (gastos + descontos) trouxe ${brl(x.fat / (x.gastos + x.desc))} em vendas.</div>` : ''}
      </div>`).join('') : '<div class="empty">Ainda sem vendas ou gastos ligados a ações.</div>'}
    </div>

    <div class="card">
      <div class="card-title"><i class="ti ti-file-spreadsheet"></i> Exportar dados (planilha / Power BI)</div>
      <div class="is" style="margin-bottom:10px">Arquivos CSV que abrem no Excel e no Google Planilhas e entram direto no Power BI. Servem também como cópia de segurança.</div>
      <div class="chips" style="margin-bottom:6px">
        <button class="chip sm ${F.expTudo ? '' : 'on'}" onclick="CP.fn.expPeriodo(false)">Só ${ano}</button>
        <button class="chip sm ${F.expTudo ? 'on' : ''}" onclick="CP.fn.expPeriodo(true)">Tudo</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        ${EXPORTS.map(([k, l]) => `<button class="btn-sec" onclick="CP.fn.exportar('${k}')"><i class="ti ti-download"></i> ${l}</button>`).join('')}
      </div>
      <button class="btn-go" style="margin-top:8px" onclick="CP.fn.exportar('tudo')"><i class="ti ti-database-export"></i> Baixar todos</button>
    </div>`;
}

/* ============ exportar CSV ============ */
const EXPORTS = [['vendas', 'Vendas'], ['itens', 'Peças vendidas'], ['pagamentos', 'Pagamentos'], ['lancamentos', 'Lançamentos'], ['clientes', 'Clientes'], ['produtos', 'Produtos']];
fn.expPeriodo = tudo => { F.expTudo = tudo; relatorios(); };
const celula = v => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  const t = String(v);
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
function baixarCSV(nome, linhas, colunas) {
  const num = new Set(colunas.filter(([, , t]) => t === 'n').map(([k]) => k));
  const txt = [colunas.map(c => c[1]).join(';'), ...linhas.map(l => colunas.map(([k]) => celula(num.has(k) && l[k] !== null && l[k] !== undefined ? Number(l[k]) : l[k])).join(';'))].join('\r\n');
  const blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const COLS = {
  vendas: [['numero', 'Venda'], ['data', 'Data'], ['cliente_nome', 'Cliente'], ['cliente_telefone', 'Telefone'], ['vendedor_email', 'Vendedora'], ['canal', 'Canal'], ['acao_nome', 'Ação'], ['embaixadora_nome', 'Embaixadora'], ['grupo_nome', 'Grupo'],
    ['pecas', 'Peças', 'n'], ['vestidos', 'Vestidos', 'n'], ['subtotal', 'Subtotal', 'n'], ['desconto_pct', 'Desconto %', 'n'], ['desconto_valor', 'Desconto R$', 'n'], ['frete_cobrado', 'Frete cobrado', 'n'], ['frete_custo', 'Frete pago', 'n'],
    ['total', 'Total', 'n'], ['pago', 'Pago', 'n'], ['taxas', 'Taxas', 'n'], ['liquido', 'Recebido líquido', 'n'], ['saldo', 'Saldo em aberto', 'n'], ['custo_pecas', 'Custo das peças', 'n'], ['status_pagamento', 'Status'], ['retirado', 'Retirado/enviado'], ['cancelada', 'Cancelada'], ['obs', 'Obs']],
  itens: [['venda_numero', 'Venda'], ['venda_data', 'Data'], ['tipo', 'Tipo'], ['descricao', 'Peça'], ['colecao', 'Coleção'], ['qtd', 'Qtd', 'n'], ['preco_unit', 'Preço unit.', 'n'], ['custo_unit', 'Custo unit.', 'n'], ['cancelada', 'Venda cancelada']],
  pagamentos: [['venda_numero', 'Venda'], ['data', 'Data'], ['forma_nome', 'Forma'], ['parcelas', 'Parcelas', 'n'], ['valor', 'Valor', 'n'], ['taxa_pct', 'Taxa %', 'n'], ['taxa_valor', 'Taxa R$', 'n'], ['valor_liquido', 'Líquido', 'n'], ['conta', 'Conta'], ['cancelada', 'Venda cancelada']],
  lancamentos: [['data_vencimento', 'Vencimento'], ['data_pagamento', 'Pagamento'], ['tipo', 'Tipo'], ['origem', 'Origem'], ['descricao', 'Descrição'], ['categoria_nome', 'Categoria'], ['entra_no_resultado', 'Entra no resultado'], ['valor', 'Valor', 'n'], ['status_efetivo', 'Status'], ['conta_nome', 'Conta'], ['conta_titular', 'Titular'], ['socia', 'Sócia'], ['obs', 'Obs']],
  clientes: [['nome', 'Nome'], ['telefone', 'Telefone'], ['origem', 'Como conheceu'], ['cep', 'CEP'], ['endereco', 'Rua'], ['numero', 'Número'], ['complemento', 'Complemento'], ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['uf', 'UF'], ['obs', 'Obs'], ['created_at', 'Cadastrada em']],
  produtos: [['tipo', 'Tipo'], ['nome', 'Nome'], ['colecao', 'Coleção'], ['preco', 'Preço', 'n'], ['custo', 'Custo', 'n'], ['ativo', 'Ativo']],
};
async function dadosExport(k, ini, fim) {
  const per = qry => ini ? qry.gte(k === 'lancamentos' ? 'data_vencimento' : 'data', ini).lte(k === 'lancamentos' ? 'data_vencimento' : 'data', fim) : qry;
  if (k === 'vendas') {
    const [vs, mg] = await Promise.all([q(per(sb.from('v_vendas').select('*')).order('numero').range(0, 99999)), q(per(sb.from('v_vendas_margem').select('id,custo_pecas')).range(0, 99999))]);
    const m = Object.fromEntries(mg.map(x => [x.id, x.custo_pecas]));
    return vs.map(v => ({ ...v, canal: label(CANAIS, v.canal), custo_pecas: m[v.id] ?? null }));
  }
  if (k === 'itens') {
    let qry = sb.from('venda_itens').select('*, vendas!inner(numero,data,cancelada), venda_item_custos(custo_unit)');
    if (ini) qry = qry.gte('vendas.data', ini).lte('vendas.data', fim);
    const l = await q(qry.range(0, 99999));
    return l.map(i => ({ ...i, venda_numero: i.vendas.numero, venda_data: i.vendas.data, cancelada: i.vendas.cancelada, custo_unit: (Array.isArray(i.venda_item_custos) ? i.venda_item_custos[0] : i.venda_item_custos)?.custo_unit ?? null }))
      .sort((a, b) => a.venda_numero - b.venda_numero);
  }
  if (k === 'pagamentos') {
    const l = await q(per(sb.from('pagamentos').select('*, vendas!inner(numero,cancelada)')).order('data').range(0, 99999));
    return l.map(p => ({ ...p, venda_numero: p.vendas.numero, cancelada: p.vendas.cancelada, conta: contaNome(p.conta_id) }));
  }
  if (k === 'lancamentos') return q(per(sb.from('v_lancamentos').select('*')).order('data_vencimento').range(0, 99999));
  if (k === 'clientes') return (await q(sb.from('clientes').select('*').order('nome').range(0, 99999))).map(c => ({ ...c, origem: c.origem ? label(ORIGENS_CLIENTE, c.origem) : '' }));
  if (k === 'produtos') return S.produtos;
}
fn.exportar = async k => {
  const ini = F.expTudo ? null : `${F.ano}-01-01`, fim = `${F.ano}-12-31`;
  const suf = F.expTudo ? 'completo' : F.ano;
  const lista = k === 'tudo' ? EXPORTS.map(e => e[0]) : [k];
  toast('Preparando arquivo…');
  try {
    for (const x of lista) {
      const linhas = await dadosExport(x, ini, fim);
      baixarCSV(`casa-penna-${x}-${suf}.csv`, linhas, COLS[x]);
      if (lista.length > 1) await new Promise(r => setTimeout(r, 400));
    }
    toast(lista.length > 1 ? `${lista.length} arquivos baixados` : 'Arquivo baixado');
  } catch (e) { toast('Não foi possível exportar', true); }
};

/* ============ devolução às sócias ============ */
const SOC = { lista: [], valores: [], devs: [] };
async function socias() {
  const [lista, valores, devs] = await Promise.all([
    q(sb.from('v_socias').select('*').order('socia').range(0, 99)),
    q(sb.from('socia_valores').select('*').order('data', { nullsFirst: false }).order('created_at').range(0, 9999)),
    q(sb.from('v_lancamentos').select('*').not('socia', 'is', null).order('data_vencimento').range(0, 9999)),
  ]);
  Object.assign(SOC, { lista, valores, devs });
  if (!F.socia) F.socia = lista[0]?.socia || 'Rosane';
  const nomes = [...new Set([F.socia, ...lista.map(x => x.socia)])];
  const s = lista.find(x => x.socia === F.socia) || { total: 0, devolvido: 0, agendado: 0 };
  const total = Number(s.total), dev = Number(s.devolvido), ag = Number(s.agendado);
  const falta = r2(total - dev);
  const vs = valores.filter(v => v.socia === F.socia);
  const ds = devs.filter(d => d.socia === F.socia);
  const porTipo = {};
  vs.forEach(v => (porTipo[v.tipo || 'Sem tipo'] = porTipo[v.tipo || 'Sem tipo'] || []).push(v));

  $('fn-corpo').innerHTML = `
    <div class="info" style="margin:0 16px 12px">Valores que uma sócia investiu do próprio bolso e que a empresa vai devolver. As devoluções saem do caixa, mas <b>não entram no resultado</b> do mês, porque não são custo da operação.</div>
    <div class="tabs">${nomes.map(n => `<button class="chip sm ${F.socia === n ? 'on' : ''}" onclick="CP.fn.socia('${esc(n)}')">${esc(n)}</button>`).join('')}
      <button class="chip sm" onclick="CP.fn.novaSocia()">+ Outra sócia</button></div>
    <div class="card">
      <div class="card-title"><i class="ti ti-user-dollar"></i> ${esc(F.socia)}</div>
      <div class="metrics" style="margin:0">
        <div class="metric mp"><div class="ml">Investido</div><div class="mv">${brl(total)}</div></div>
        <div class="metric mg"><div class="ml">Devolvido</div><div class="mv">${brl(dev)}</div></div>
        <div class="metric mb"><div class="ml">Falta</div><div class="mv">${brl(falta)}</div></div>
      </div>
      ${total ? `<div class="prog" style="margin-top:12px"><div class="pf" style="width:${Math.min(100, dev / total * 100)}%;background:var(--c2)"></div></div>
        <div class="is" style="margin-top:6px">${Math.round(dev / total * 100)}% devolvido${ag ? ` · ${brl(ag)} já agendado` : ''}</div>` : ''}
    </div>
    <div class="sec" style="display:grid;gap:8px;margin-bottom:12px">
      <button class="btn-go" onclick="CP.fn.devolucao()"><i class="ti ti-cash"></i> Registrar devolução</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button class="btn-sec" onclick="CP.fn.valorSocia()"><i class="ti ti-plus"></i> Adicionar valor</button>
        <button class="btn-sec" onclick="CP.fn.colarLista()"><i class="ti ti-clipboard-list"></i> Colar lista</button>
      </div>
    </div>
    <div class="card"><div class="card-title"><i class="ti ti-arrow-back-up"></i> Devoluções <span class="right">${brl(dev + ag)}</span></div>
      ${ds.length ? ds.map(d => `<div class="item click" onclick="CP.fn.devolucao('${d.id}')"><div class="im"><div class="in">${dataBR(d.data_vencimento)}</div>
        <div class="is">${statusBadge(d.status_efetivo === 'vencido' ? 'em_aberto' : d.status_efetivo)}${d.obs ? ' · ' + esc(d.obs) : ''}</div></div><div class="iv">${brl(d.valor)}</div></div>`).join('') : '<div class="empty">Nenhuma devolução ainda. As devoluções começam em abril.</div>'}</div>
    <div class="card"><div class="card-title"><i class="ti ti-list-details"></i> Valores investidos <span class="right">${vs.length} ite${vs.length === 1 ? 'm' : 'ns'}</span></div>
      ${vs.length ? Object.entries(porTipo).map(([t, l]) => `<div class="row" style="padding-top:12px"><b>${esc(t)}</b><b>${brl(soma(l))}</b></div>
        ${l.map(v => `<div class="item click" onclick="CP.fn.valorSocia('${v.id}')"><div class="im"><div class="in" style="white-space:normal">${esc(v.descricao)}</div>
          <div class="is">${v.data ? dataBR(v.data) : 'sem data'}${v.obs ? ' · ' + esc(v.obs) : ''}</div></div><div class="iv">${brl(v.valor)}</div></div>`).join('')}`).join('')
        : '<div class="empty">Nenhum valor ainda. Use "Colar lista" para trazer tudo de uma vez da sua planilha.</div>'}</div>`;
}
fn.socia = n => { F.socia = n; socias(); };
fn.novaSocia = () => {
  const n = prompt('Nome da sócia');
  if (n && n.trim()) { F.socia = n.trim(); socias(); }
};
const tiposSocia = () => [...new Set(SOC.valores.map(v => v.tipo).filter(Boolean).concat(['Tecidos e aviamentos', 'Máquinas e equipamentos', 'Estoque de trajes', 'Reforma e estrutura', 'Marketing', 'Outros']))];

fn.valorSocia = id => {
  const v = id ? SOC.valores.find(x => x.id === id) : { socia: F.socia };
  abrirModal(`<h3>${id ? 'Valor investido' : 'Adicionar valor'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Descrição</label><input id="sv-desc" value="${esc(v.descricao)}" placeholder="Ex.: Máquina reta Juki"></div>
    <div class="r2">
      <div class="field"><label>Valor (R$)</label><input id="sv-valor" inputmode="decimal" value="${inputNum(v.valor)}"></div>
      <div class="field"><label>Data</label><input id="sv-data" type="date" value="${v.data || ''}"></div>
    </div>
    <div class="field"><label>Tipo</label><input id="sv-tipo" list="sv-tipos" value="${esc(v.tipo)}"><datalist id="sv-tipos">${tiposSocia().map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
    <div class="field"><label>Observação</label><input id="sv-obs" value="${esc(v.obs)}"></div>
    <div class="mact"><button class="btn-go" onclick="CP.fn.salvarValorSocia('${id || ''}')">Salvar</button>
    ${id ? `<button class="btn-danger" onclick="CP.fn.apagarValorSocia('${id}')">Excluir</button>` : ''}</div>`);
};
fn.salvarValorSocia = async id => {
  const o = { socia: F.socia, descricao: $('sv-desc').value.trim(), valor: r2(num($('sv-valor').value)), data: $('sv-data').value || null, tipo: $('sv-tipo').value.trim() || null, obs: $('sv-obs').value.trim() || null };
  if (!o.descricao) return toast('Informe a descrição', true);
  if (!(o.valor > 0)) return toast('Informe o valor', true);
  if (id) await q(sb.from('socia_valores').update(o).eq('id', id));
  else await q(sb.from('socia_valores').insert(o));
  fecharModal(); toast('Valor salvo'); socias();
};
fn.apagarValorSocia = async id => {
  if (!confirm('Excluir este valor?')) return;
  await q(sb.from('socia_valores').delete().eq('id', id));
  fecharModal(); socias();
};

/* colar lista da planilha */
function valorBR(t) {
  t = String(t).trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');          // 1.234 = mil duzentos e trinta e quatro
  const n = num(t);
  return n > 0 ? r2(n) : null;
}
function dataISO(t) {
  t = String(t).trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return t;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return null;
}
let COLADOS = [];
fn.colarLista = () => {
  abrirModal(`<h3>Colar lista<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="info">Copie as linhas da sua planilha e cole aqui. Uma linha por item, com <b>descrição</b> e <b>valor</b>. Se tiver, pode vir também a <b>data</b> e o <b>tipo</b>, em qualquer ordem. Linha de cabeçalho ou de total é ignorada.</div>
    <div class="field"><textarea id="cl-txt" style="min-height:160px" placeholder="Máquina reta Juki	2.300,00	10/03/2024	Máquinas&#10;Tecido jacquard	850,00"></textarea></div>
    <div class="field"><label>Tipo para as linhas sem tipo</label><input id="cl-tipo" list="cl-tipos" placeholder="Opcional"><datalist id="cl-tipos">${tiposSocia().map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
    <button class="btn-sec" onclick="CP.fn.lerLista()">Conferir</button>
    <div id="cl-prev" style="margin-top:12px"></div>`);
};
fn.lerLista = () => {
  const tipoPadrao = $('cl-tipo').value.trim() || null;
  COLADOS = [];
  const ignoradas = [];
  $('cl-txt').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(linha => {
    const partes = (linha.includes('\t') ? linha.split('\t') : linha.split(';')).map(x => x.trim()).filter(Boolean);
    let valor = null, data = null; const textos = [];
    partes.forEach(p => {
      const d = dataISO(p); if (d && !data) { data = d; return; }
      const v = valorBR(p); if (v !== null) { valor = v; return; }
      textos.push(p);
    });
    if (valor === null || !textos.length || /^total/i.test(textos[0])) { ignoradas.push(linha); return; }
    COLADOS.push({ socia: F.socia, descricao: textos[0], tipo: textos[1] || tipoPadrao, data, valor });
  });
  $('cl-prev').innerHTML = (COLADOS.length ? `<div class="card" style="margin:0 0 10px"><div class="card-title">${COLADOS.length} ite${COLADOS.length === 1 ? 'm' : 'ns'} · ${brl(COLADOS.reduce((s, x) => s + x.valor, 0))}</div>
      ${COLADOS.map(c => `<div class="item"><div class="im"><div class="in" style="white-space:normal">${esc(c.descricao)}</div><div class="is">${c.data ? dataBR(c.data) : 'sem data'} · ${esc(c.tipo || 'sem tipo')}</div></div><div class="iv">${brl(c.valor)}</div></div>`).join('')}</div>
      <button class="btn-go" onclick="CP.fn.salvarLista()">Salvar ${COLADOS.length} ite${COLADOS.length === 1 ? 'm' : 'ns'} para ${esc(F.socia)}</button>` : '')
    + (ignoradas.length ? `<div class="warn" style="margin-top:10px">${ignoradas.length} linha${ignoradas.length === 1 ? '' : 's'} sem valor ou descrição foram ignoradas:<br>${ignoradas.slice(0, 5).map(esc).join('<br>')}${ignoradas.length > 5 ? '<br>…' : ''}</div>` : '');
};
fn.salvarLista = async () => {
  if (!COLADOS.length) return;
  await q(sb.from('socia_valores').insert(COLADOS));
  fecharModal(); toast(`${COLADOS.length} valores salvos`); COLADOS = []; socias();
};

/* devoluções */
fn.devolucao = id => {
  const d = id ? SOC.devs.find(x => x.id === id) : { data_vencimento: hoje(), status: 'pago' };
  const pago = d.status === 'pago';
  abrirModal(`<h3>${id ? 'Devolução' : `Devolução para ${esc(F.socia)}`}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="r2">
      <div class="field"><label>Valor (R$)</label><input id="dv-valor" inputmode="decimal" value="${inputNum(d.valor)}"></div>
      <div class="field"><label>Data</label><input id="dv-data" type="date" value="${d.data_vencimento}"></div>
    </div>
    <div class="toggle" onclick="CP.fn.tgDev()"><span>Já foi pago</span><span id="dv-pago" data-on="${pago ? 1 : 0}">${sw(pago)}</span></div>
    <div class="is" style="margin-bottom:10px">Desligado = fica agendado em "A pagar" para não esquecer.</div>
    <div class="field"><label>Sai de</label>${selConta('dv-conta', d.conta_id || lembrado('cp-conta-saida'))}</div>
    <div class="field"><label>Observação</label><input id="dv-obs" value="${esc(d.obs)}" placeholder="Ex.: Pix"></div>
    <div class="mact"><button class="btn-go" onclick="CP.fn.salvarDev('${id || ''}')">Salvar</button>
    ${id ? `<button class="btn-danger" onclick="CP.fn.apagarDev('${id}')">Excluir</button>` : ''}</div>`);
};
fn.tgDev = () => { const el = $('dv-pago'); const on = el.dataset.on !== '1'; el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on); };
fn.salvarDev = async id => {
  const valor = r2(num($('dv-valor').value)), data = $('dv-data').value, pago = $('dv-pago').dataset.on === '1';
  const contaDev = $('dv-conta').value || null;
  if (!(valor > 0)) return toast('Informe o valor', true);
  if (pago && !contaDev) return toast('Escolha de qual conta saiu', true);
  if (!data) return toast('Informe a data', true);
  const s = SOC.lista.find(x => x.socia === F.socia);
  const atual = id ? Number(SOC.devs.find(x => x.id === id).valor) : 0;
  const falta = s ? Number(s.total) - Number(s.devolvido) - Number(s.agendado) + atual : 0;
  if (valor > falta + 0.009 && !confirm(`Esse valor passa do que falta devolver (${brl(falta)}). Salvar mesmo assim?`)) return;
  let cat = (S.categorias || []).find(c => c.nome === 'Devolução à sócia');
  if (!cat) { S.categorias = await q(sb.from('categorias_fin').select('*').order('tipo').order('nome').range(0, 999)); cat = S.categorias.find(c => c.nome === 'Devolução à sócia'); }
  if (!cat) return toast('Categoria "Devolução à sócia" não encontrada em Cadastros', true);
  const o = { tipo: 'saida', origem: 'manual', descricao: `Devolução à sócia ${F.socia}`, socia: F.socia, categoria_id: cat?.id || null, valor, data_vencimento: data, status: pago ? 'pago' : 'em_aberto', data_pagamento: pago ? data : null, obs: $('dv-obs').value.trim() || null, conta_id: contaDev };
  lembrar('cp-conta-saida', contaDev);
  if (id) await q(sb.from('lancamentos').update(o).eq('id', id));
  else await q(sb.from('lancamentos').insert(o));
  fecharModal(); toast('Devolução salva'); socias();
};
fn.apagarDev = async id => {
  if (!confirm('Excluir esta devolução?')) return;
  await q(sb.from('lancamentos').delete().eq('id', id));
  fecharModal(); socias();
};

/* ============ contas e saldos ============ */
const ICONE_CONTA = { banco: 'building-bank', maquininha: 'device-mobile', dinheiro: 'cash' };
let CT = { contas: [], semConta: [], transf: [] };
async function contas() {
  const [cs, semConta, transf] = await Promise.all([
    q(sb.from('v_contas').select('*').order('ordem').range(0, 99)),
    q(sb.from('v_lancamentos').select('*').is('conta_id', null).eq('status_efetivo', 'pago').range(0, 9999)),
    q(sb.from('transferencias').select('*').order('data', { ascending: false }).order('created_at', { ascending: false }).range(0, 19)),
  ]);
  CT = { contas: cs, semConta, transf };
  S.contas = cs.map(({ saldo, a_receber, ...c }) => c);
  if (F.contaId && cs.some(c => c.id === F.contaId)) { EXT.ok = false; return paginaExtrato(); }
  const ativas = cs.filter(c => c.ativo);
  const total = soma(ativas, 'saldo'), futuro = soma(ativas, 'a_receber');
  const card = c => `<div class="conta-card" onclick="CP.fn.abrirConta('${c.id}')">
      <div style="display:flex;align-items:center;gap:8px;color:var(--text2);font-size:13px"><i class="ti ti-${ICONE_CONTA[c.tipo]}" style="font-size:18px;color:var(--c1)"></i>${esc(c.nome)}${c.ativo ? '' : ' <span class="badge bgr">inativa</span>'}</div>
      <div class="conta-saldo" style="color:var(--${Number(c.saldo) < 0 ? 'c5' : 'text'})">${brl(c.saldo)}</div>
      <div class="is">${Number(c.a_receber) ? `+ ${brl(c.a_receber)} a cair` : esc(c.titular || '')}</div>
      <div class="is" style="margin-top:8px;color:var(--c1);font-weight:500">Ver extrato <i class="ti ti-chevron-right"></i></div>
    </div>`;
  $('fn-corpo').innerHTML = `
    ${semConta.length ? `<div class="card" style="border-color:var(--c4)"><div class="card-title" style="color:var(--c4)"><i class="ti ti-alert-triangle"></i> ${semConta.length} movimento${semConta.length === 1 ? '' : 's'} sem conta</div>
      <div class="is" style="margin-bottom:6px">Não entram em nenhum saldo até você dizer onde entraram ou de onde saíram.</div>
      ${semConta.map(l => `<div class="item"><div class="im"><div class="in" style="white-space:normal">${esc(l.descricao)}</div><div class="is">${dataBR(l.data_efetiva)} · ${l.tipo === 'entrada' ? '+' : '−'} ${brl(l.valor)}</div></div>
        <select class="inp" style="width:auto;max-width:48%;padding:8px;font-size:14px" onchange="CP.fn.atribuirConta('${l.id}','${l.pagamento_id || ''}',this.value)"><option value="">Conta…</option>${ativas.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></div>`).join('')}</div>` : ''}
    <div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
      <div><div class="is" style="text-transform:uppercase;letter-spacing:.5px">Saldo total</div><div style="font-size:24px;font-weight:600;color:var(--${total >= 0 ? 'c2' : 'c5'})">${brl(total)}</div>
        ${futuro ? `<div class="is">+ ${brl(futuro)} de cartão a cair</div>` : ''}</div>
      <button class="btn-go" style="width:auto;padding:12px 16px" onclick="CP.fn.transferir()"><i class="ti ti-arrows-right-left"></i> Transferir</button>
    </div>
    <div class="contas-grid">${cs.map(card).join('')}</div>
    ${transf.length ? `<div class="card"><div class="card-title"><i class="ti ti-arrows-right-left"></i> Últimas transferências</div>
      ${transf.map(t => `<div class="item"><div class="im"><div class="in" style="white-space:normal">${esc(contaNome(t.conta_origem_id))} → ${esc(contaNome(t.conta_destino_id))}</div><div class="is">${dataBR(t.data)}${t.obs ? ' · ' + esc(t.obs) : ''}</div></div>
        <div class="iv">${brl(t.valor)}</div><button class="delbtn" onclick="CP.fn.apagarTransf('${t.id}')"><i class="ti ti-trash"></i></button></div>`).join('')}</div>` : ''}
    <div class="sec"><button class="btn-link" onclick="CP.fn.editarConta()">+ Nova conta</button></div>`;
}

fn.atribuirConta = async (lancId, pagId, contaId) => {
  if (!contaId) return;
  if (pagId) await q(sb.from('pagamentos').update({ conta_id: contaId }).eq('id', pagId));
  else await q(sb.from('lancamentos').update({ conta_id: contaId }).eq('id', lancId));
  toast('Conta definida'); contas();
};

/* extrato da conta, como o do banco */
fn.abrirConta = id => { F.contaId = id; F.extMes = hoje().slice(0, 7); contas(); $('scroll').scrollTop = 0; };
fn.voltarContas = () => { F.contaId = null; contas(); };
fn.extMes = n => { F.extMes = somaMes(F.extMes, n); paginaExtrato(); };
let EXT = { conta: null, movs: [], futuros: [] };
async function paginaExtrato() {
  const c = CT.contas.find(x => x.id === F.contaId);
  if (EXT.conta !== c.id || !EXT.ok) {
    const [movs, futuros] = await Promise.all([
      q(sb.from('v_extrato').select('*').eq('conta_id', c.id).not('data', 'is', null).order('data').range(0, 9999)),
      q(sb.from('v_lancamentos').select('*').eq('conta_id', c.id).eq('status_efetivo', 'em_aberto').order('data_vencimento').range(0, 9999)),
    ]);
    EXT = { conta: c.id, movs, futuros, ok: true };
  }
  // saldo linha a linha a partir do saldo inicial; o que veio antes já está dentro do saldo inicial
  const d0 = c.data_saldo_inicial;
  let saldo = Number(c.saldo_inicial);
  const todas = EXT.movs.map(m => {
    if (m.data < d0) return { ...m, antes: true };
    saldo += Number(m.valor); return { ...m, saldo };
  });
  const mes = F.extMes, ini = mes + '-01', fimM = fimMes(mes);
  const depoisAte = todas.filter(m => !m.antes && m.data < ini);
  const saldoAnterior = depoisAte.length ? depoisAte.at(-1).saldo : Number(c.saldo_inicial);
  const doMes = todas.filter(m => m.data >= ini && m.data <= fimM);
  const contam = doMes.filter(m => !m.antes);
  const ent = contam.filter(m => Number(m.valor) > 0).reduce((t, m) => t + Number(m.valor), 0);
  const sai = contam.filter(m => Number(m.valor) < 0).reduce((t, m) => t - Number(m.valor), 0);
  const saldoFinal = saldoAnterior + ent - sai;
  const porDia = {};
  doMes.forEach(m => (porDia[m.data] = porDia[m.data] || []).push(m));
  const dias = Object.keys(porDia).sort().reverse();
  const antesDoInicio = fimM < d0;
  const inicioNoMes = d0 >= ini && d0 <= fimM;
  const temAntes = todas.some(m => m.antes);
  $('fn-corpo').innerHTML = `
    <div class="sec" style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
      <button class="iconbtn" onclick="CP.fn.voltarContas()"><i class="ti ti-arrow-left"></i></button>
      <div style="flex:1;min-width:0"><div style="font-family:Lora,serif;font-size:19px;font-weight:600">${esc(c.nome)}</div><div class="is">${esc(c.titular || '')}</div></div>
      <button class="iconbtn" onclick="CP.fn.editarConta('${c.id}')"><i class="ti ti-pencil"></i></button>
    </div>
    <div class="card" style="text-align:center">
      <div class="is" style="text-transform:uppercase;letter-spacing:.5px">Saldo atual</div>
      <div style="font-size:30px;font-weight:600;color:var(--${Number(c.saldo) < 0 ? 'c5' : 'text'})">${brl(c.saldo)}</div>
      ${Number(c.a_receber) ? `<div class="is">+ ${brl(c.a_receber)} de cartão a cair</div>` : ''}
    </div>
    <div class="sec" style="display:flex;align-items:center;justify-content:center;gap:14px;margin:6px 0 10px">
      <button class="iconbtn" onclick="CP.fn.extMes(-1)"><i class="ti ti-chevron-left"></i></button>
      <b style="font-family:Lora,serif;font-size:16px;min-width:150px;text-align:center;text-transform:capitalize">${mesNome(mes)}</b>
      <button class="iconbtn" onclick="CP.fn.extMes(1)"><i class="ti ti-chevron-right"></i></button></div>
    <div class="card">
      ${antesDoInicio ? `<div class="is">Este mês é anterior ao saldo inicial (${dataBR(d0)}). Os movimentos abaixo já estão dentro do saldo inicial informado.</div>` : `
      <div class="row"><span class="muted">${inicioNoMes ? `Saldo inicial em ${dataBR(d0)}` : 'Saldo anterior'}</span><span>${brl(saldoAnterior)}</span></div>
      <div class="row"><span class="muted">Entradas</span><span style="color:var(--c2)">+ ${brl(ent)}</span></div>
      <div class="row"><span class="muted">Saídas</span><span style="color:var(--c5)">− ${brl(sai)}</span></div>
      <div class="row tot" style="font-size:16px"><span>Saldo no fim do mês</span><span>${brl(saldoFinal)}</span></div>`}
    </div>
    <div class="card">${dias.length ? dias.map(d => `
        <div style="display:flex;justify-content:space-between;padding:10px 0 2px;font-size:12px;color:var(--text2);text-transform:uppercase;letter-spacing:.5px"><span>${dataBR(d)}</span><span>${d < d0 ? 'antes do saldo inicial' : 'saldo ' + brl(porDia[d].filter(m => !m.antes).at(-1).saldo)}</span></div>
        ${porDia[d].slice().reverse().map(m => `<div class="item" style="padding:8px 0;${m.antes ? 'opacity:.55' : ''}"><div class="im"><div class="in" style="white-space:normal;font-weight:400">${esc(m.descricao)}</div>${m.antes ? '<div class="is">já incluído no saldo inicial</div>' : ''}</div>
          <div class="iv ${Number(m.valor) >= 0 ? 'g' : 'r'}">${Number(m.valor) >= 0 ? '+' : '−'} ${brl(Math.abs(m.valor))}</div></div>`).join('')}`).join('')
      : '<div class="empty">Nenhum movimento neste mês.</div>'}</div>
    ${temAntes && Number(c.saldo_inicial) === 0 ? `<div class="sec"><div class="warn">Há movimentos antes de ${dataBR(d0)} que ficam fora do saldo, porque o saldo inicial está zerado. Toque no lápis e informe o saldo inicial.</div></div>` : ''}
    ${EXT.futuros.length ? `<div class="card"><div class="card-title"><i class="ti ti-clock"></i> Previsto para esta conta</div>
      ${EXT.futuros.map(l => `<div class="item"><div class="im"><div class="in" style="white-space:normal;font-weight:400">${esc(l.descricao)}</div><div class="is">${dataBR(l.data_vencimento)}</div></div>
        <div class="iv ${l.tipo === 'entrada' ? 'g' : 'r'}">${l.tipo === 'entrada' ? '+' : '−'} ${brl(l.valor)}</div></div>`).join('')}</div>` : ''}
    <div class="card" id="ext-conf">
      <div class="card-title"><i class="ti ti-scale"></i> Conferir com o extrato</div>
      <input type="hidden" id="cf-conta" value="${c.id}">
      <div class="field" style="margin-bottom:6px"><label>Saldo que aparece hoje no ${c.tipo === 'maquininha' ? 'app da InfinitePay' : c.tipo === 'dinheiro' ? 'caixa (contado)' : 'extrato do banco'}</label>
        <input id="cf-real" inputmode="decimal" placeholder="R$" oninput="CP.fn.difConf()"></div>
      <div id="cf-dif"></div>
    </div>
    <div class="sec" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button class="btn-sec" onclick="CP.fn.transferir('${c.id}')"><i class="ti ti-arrows-right-left"></i> Transferir</button>
      <button class="btn-sec" onclick="CP.fn.novo('saida')"><i class="ti ti-minus"></i> Lançar despesa</button>
    </div>`;
}

fn.editarConta = id => {
  const c = id ? CT.contas.find(x => x.id === id) : { tipo: 'banco', ativo: true, saldo_inicial: 0, data_saldo_inicial: hoje(), ordem: CT.contas.length + 1 };
  abrirModal(`<h3>${id ? 'Editar conta' : 'Nova conta'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome</label><input id="ec-nome" value="${esc(c.nome)}"></div>
    <div class="r2">
      <div class="field"><label>Titular (CNPJ)</label><input id="ec-tit" value="${esc(c.titular)}" placeholder="Rosane, Daniella…"></div>
      <div class="field"><label>Tipo</label><select id="ec-tipo">${[['banco', 'Banco'], ['maquininha', 'Maquininha'], ['dinheiro', 'Dinheiro']].map(([v, l]) => `<option value="${v}" ${c.tipo === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    <div class="r2">
      <div class="field"><label>Saldo inicial (R$)</label><input id="ec-saldo" inputmode="decimal" value="${inputNum(c.saldo_inicial)}"></div>
      <div class="field"><label>Na data</label><input id="ec-data" type="date" value="${c.data_saldo_inicial}"></div>
    </div>
    <div class="info" style="margin-bottom:10px">O sistema soma só o que entrou e saiu <b>a partir dessa data</b>. Duas formas de preencher:<br>
      <b>1.</b> Saldo de <b>hoje</b> no extrato, com a data de hoje. Tudo o que já foi lançado antes de hoje já está dentro desse saldo.<br>
      <b>2.</b> Saldo de um dia anterior (por exemplo, o fim de novembro), com essa data. Assim as vendas e despesas lançadas depois somam no saldo.</div>
    <div class="toggle" onclick="CP.fn.tgConta()"><span>Conta ativa</span><span id="ec-ativo" data-on="${c.ativo ? 1 : 0}">${sw(c.ativo)}</span></div>
    <div class="mact"><button class="btn-go" onclick="CP.fn.salvarConta('${id || ''}')">Salvar</button></div>`);
};
fn.tgConta = () => { const el = $('ec-ativo'); const on = el.dataset.on !== '1'; el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on); };
fn.salvarConta = async id => {
  const o = { nome: $('ec-nome').value.trim(), titular: $('ec-tit').value.trim() || null, tipo: $('ec-tipo').value, saldo_inicial: r2(num($('ec-saldo').value)), data_saldo_inicial: $('ec-data').value || hoje(), ativo: $('ec-ativo').dataset.on === '1' };
  if (!o.nome) return toast('Informe o nome', true);
  if (id) await q(sb.from('contas').update(o).eq('id', id));
  else await q(sb.from('contas').insert({ ...o, ordem: CT.contas.length + 1 }));
  EXT.ok = false; fecharModal(); toast('Conta salva'); contas();
};

fn.transferir = (de = '') => {
  abrirModal(`<h3>Transferência entre contas<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Saiu de</label>${selConta('tr-de', de || lembrado('cp-transf-de'))}</div>
    <div class="field"><label>Entrou em</label>${selConta('tr-para', lembrado('cp-transf-para'))}</div>
    <div class="r2">
      <div class="field"><label>Valor (R$)</label><input id="tr-valor" inputmode="decimal"></div>
      <div class="field"><label>Data</label><input id="tr-data" type="date" value="${hoje()}"></div>
    </div>
    <div class="field"><label>Observação</label><input id="tr-obs" placeholder="Ex.: repasse da InfinitePay"></div>
    <div class="is" style="margin-bottom:6px">Transferência não é entrada nem despesa: só move o dinheiro entre as contas.</div>
    <div class="mact"><button class="btn-go" onclick="CP.fn.salvarTransf()">Salvar transferência</button></div>`);
};
fn.salvarTransf = async () => {
  const o = { conta_origem_id: $('tr-de').value, conta_destino_id: $('tr-para').value, valor: r2(num($('tr-valor').value)), data: $('tr-data').value || hoje(), obs: $('tr-obs').value.trim() || null };
  if (!o.conta_origem_id || !o.conta_destino_id) return toast('Escolha as duas contas', true);
  if (o.conta_origem_id === o.conta_destino_id) return toast('As contas precisam ser diferentes', true);
  if (!(o.valor > 0)) return toast('Informe o valor', true);
  await q(sb.from('transferencias').insert(o));
  lembrar('cp-transf-de', o.conta_origem_id); lembrar('cp-transf-para', o.conta_destino_id);
  EXT.ok = false; fecharModal(); toast('Transferência salva'); contas();
};
fn.apagarTransf = async id => {
  if (!confirm('Excluir esta transferência?')) return;
  await q(sb.from('transferencias').delete().eq('id', id));
  EXT.ok = false; toast('Transferência excluída'); contas();
};

fn.conferir = (contaId = '') => {
  if (contaId) return fn.abrirConta(contaId);
  abrirModal(`<h3>Conferir saldo<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="info">Escolha a conta e digite o saldo que aparece agora no extrato do banco ou no app da InfinitePay. Se não bater, o sistema mostra a diferença e você diz o que ela é.</div>
    <div class="field"><label>Conta</label>${selConta('cf-conta', contaId)}</div>
    <div class="field"><label>Saldo no extrato hoje (R$)</label><input id="cf-real" inputmode="decimal" oninput="CP.fn.difConf()"></div>
    <div id="cf-dif"></div>`);
  $('cf-conta').onchange = () => fn.difConf();
};
let CF = { tipo: '' };
fn.difConf = (tipo) => {
  const c = CT.contas.find(x => x.id === $('cf-conta').value);
  const real = $('cf-real').value.trim();
  if (!c || !real) return ($('cf-dif').innerHTML = '');
  const dif = r2(num(real) - Number(c.saldo));
  if (Math.abs(dif) < 0.01) return ($('cf-dif').innerHTML = `<div class="info" style="background:var(--c2bg);color:var(--c2)"><b>Bateu!</b> O sistema também mostra ${brl(c.saldo)}.</div>`);
  const opcoes = dif < 0
    ? [['taxa', 'Taxa de cartão', 'Despesa que entra no resultado (categoria Taxas de cartão).'],
       ['tarifa', 'Tarifa bancária', 'Despesa que entra no resultado (categoria Taxas bancárias).'],
       ['ajuste', 'Só ajustar o saldo', 'Corrige o saldo sem entrar no resultado. Use para erro de lançamento antigo.']]
    : [['entrada', 'Rendimento / outra entrada', 'Entrada que entra no resultado (categoria Outras entradas).'],
       ['ajuste', 'Só ajustar o saldo', 'Corrige o saldo sem entrar no resultado.']];
  CF.tipo = tipo || (dif < 0 ? (c.tipo === 'maquininha' ? 'ajuste' : 'tarifa') : (c.tipo === 'maquininha' ? 'ajuste' : 'entrada'));
  const sel = opcoes.find(o => o[0] === CF.tipo) || opcoes[0];
  // vendas que entraram desde a última conferência de taxa, para mostrar o percentual
  let resumoTaxa = '';
  if (CF.tipo === 'taxa' && dif < 0 && EXT.conta === c.id) {
    const ms = EXT.movs.filter(m => m.data >= c.data_saldo_inicial);
    const ultima = ms.filter(m => (m.descricao || '').startsWith('Taxas de cartão')).at(-1);
    const vendas = ms.filter(m => (m.descricao || '').startsWith('Venda #') && Number(m.valor) > 0 && (!ultima || m.data > ultima.data));
    const bruto = vendas.reduce((t, m) => t + Number(m.valor), 0);
    if (vendas.length) resumoTaxa = `<div class="info">${vendas.length} venda${vendas.length === 1 ? '' : 's'} ${ultima ? `desde a última conferência de taxa (${dataBR(ultima.data)})` : 'nesta conta'}, somando ${brl(bruto)}.<br>A diferença de ${brl(Math.abs(dif))} dá uma taxa média de <b>${(Math.abs(dif) / bruto * 100).toFixed(2).replace('.', ',')}%</b>.</div>`;
  }
  $('cf-dif').innerHTML = `<div class="warn">O sistema mostra ${brl(c.saldo)}. Diferença de <b>${dif > 0 ? '+' : '−'} ${brl(Math.abs(dif))}</b>.<br>${c.tipo === 'maquininha' ? 'As taxas já são descontadas em cada venda. Antes de ajustar, confira se falta lançar alguma venda ou transferência, ou se a taxa de alguma venda veio diferente (ajuste no detalhe da venda).' : 'Antes, confira se falta lançar alguma venda, despesa ou transferência.'}</div>
    <div class="field"><label>O que é essa diferença?</label></div>
    <div class="chips">${opcoes.map(o => `<button class="chip sm ${CF.tipo === o[0] ? 'on' : ''}" onclick="CP.fn.difConf('${o[0]}')">${o[1]}</button>`).join('')}</div>
    <div class="is" style="margin-bottom:10px">${sel[2]}</div>
    ${resumoTaxa}
    <div class="field"><label>Período / observação</label><input id="cf-motivo" placeholder="${CF.tipo === 'taxa' ? 'Ex.: taxas InfinitePay de 01 a 15/04' : 'Opcional'}"></div>
    <button class="btn-go" onclick="CP.fn.ajustar(${dif})">Registrar ${dif > 0 ? '+' : '−'} ${brl(Math.abs(dif))}</button>`;
};
fn.ajustar = async dif => {
  const contaId = $('cf-conta').value, c = CT.contas.find(x => x.id === contaId);
  const obs = $('cf-motivo').value.trim();
  if (CF.tipo === 'ajuste') {
    if (!obs) return toast('Informe o motivo do ajuste', true);
    await q(sb.from('ajustes_saldo').insert({ conta_id: contaId, valor: dif, motivo: obs, data: hoje() }));
  } else {
    const nomeCat = { taxa: 'Taxas de cartão', tarifa: 'Taxas bancárias', entrada: 'Outras entradas' }[CF.tipo];
    if (!S.categorias.some(x => x.nome === nomeCat)) S.categorias = await q(sb.from('categorias_fin').select('*').order('tipo').order('nome').range(0, 999));
    const cat = S.categorias.find(x => x.nome === nomeCat);
    const desc = { taxa: `Taxas de cartão · ${c.nome}`, tarifa: `Tarifa bancária · ${c.nome}`, entrada: `Rendimento / entrada · ${c.nome}` }[CF.tipo];
    await q(sb.from('lancamentos').insert({
      tipo: dif < 0 ? 'saida' : 'entrada', origem: 'manual', descricao: desc, categoria_id: cat?.id || null,
      valor: Math.abs(dif), data_vencimento: hoje(), data_pagamento: hoje(), status: 'pago', conta_id: contaId, obs: obs || null,
    }));
  }
  EXT.ok = false; fecharModal(); toast('Registrado. Saldo conferido.'); contas();
};
