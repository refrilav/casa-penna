import { sb, TIPOS_ACAO } from './config.js?v=15';
import { $, esc, brl, num, r2, inputNum, hoje, dataBR, mesNome, somaMes, fimMes, fone, digitos, label, toast, q, abrirModal, fecharModal, sw } from './ui.js?v=15';
import { S, CP } from './state.js?v=15';

const mk = (CP.mk = {});
let vistaSalva = 'grade';
try { vistaSalva = localStorage.getItem('cp-cal-vista') || 'grade'; } catch (e) {}
const MK = { aba: 'acoes', mes: hoje().slice(0, 7), acaoId: null, acaoAba: 'geral', canal: '', vista: vistaSalva, dia: null };
const D = { tarefas: [], posts: [], orc: [], forn: [], gastos: [] };

const CANAIS_POST = [['feed', 'Feed'], ['reels', 'Reels'], ['carrossel', 'Carrossel'], ['stories', 'Stories'], ['whatsapp', 'WhatsApp'], ['presencial', 'Presencial'], ['outro', 'Outro']];
const STATUS_POST = [['ideia', 'Ideia'], ['roteiro', 'Roteiro'], ['producao', 'Produção'], ['agendado', 'Agendado'], ['publicado', 'Publicado']];
const STATUS_ACAO = [['planejada', 'Planejada'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída'], ['cancelada', 'Cancelada']];
const STATUS_TAREFA = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['feito', 'Feito']];
const STATUS_ORC = [['previsto', 'Previsto'], ['contratado', 'Contratado'], ['pago', 'Pago'], ['cancelado', 'Cancelado']];
const COR_POST = { ideia: 'bgr', roteiro: 'bb', producao: 'ba', agendado: 'bp', publicado: 'bg' };
const COR_ACAO = { planejada: 'bgr', em_andamento: 'bb', concluida: 'bg', cancelada: 'br' };
const ICONE_CANAL = { feed: 'photo', reels: 'movie', carrossel: 'layout-cards', stories: 'circle-dashed', whatsapp: 'brand-whatsapp', presencial: 'users', outro: 'dots' };

const acoesMkt = () => S.acoes.filter(a => a.tipo !== 'negociacao');
const acao = id => S.acoes.find(a => a.id === id);
const periodo = a => a.inicio ? `${dataBR(a.inicio)}${a.fim && a.fim !== a.inicio ? ' a ' + dataBR(a.fim) : ''}` : 'sem data';
const soma = (l, k) => l.reduce((s, x) => s + Number(x[k] || 0), 0);

async function carregar() {
  const [acoes, tarefas, posts, orc, forn, gastos] = await Promise.all([
    q(sb.from('acoes').select('*').order('inicio', { nullsFirst: false }).range(0, 999)),
    q(sb.from('acao_tarefas').select('*').order('prazo', { nullsFirst: false }).range(0, 9999)),
    q(sb.from('posts').select('*').order('data', { nullsFirst: false }).order('hora').range(0, 9999)),
    q(sb.from('acao_orcamento').select('*').order('created_at').range(0, 9999)),
    q(sb.from('fornecedores').select('*').order('nome').range(0, 999)),
    q(sb.from('v_lancamentos').select('id,acao_id,valor,tipo,status_efetivo').not('acao_id', 'is', null).range(0, 9999)),
  ]);
  S.acoes = acoes;
  Object.assign(D, { tarefas, posts, orc, forn, gastos: gastos.filter(g => g.tipo === 'saida' && g.status_efetivo !== 'cancelado') });
}

export async function telaMarketing() {
  $('view').innerHTML = '<div class="loading">Carregando…</div>';
  await carregar();
  desenhar();
}
function desenhar() {
  if (MK.acaoId) return paginaAcao();
  const ABAS = [['acoes', 'Ações'], ['calendario', 'Calendário de posts'], ['tarefas', 'Tarefas'], ['fornecedores', 'Fornecedores']];
  $('view').innerHTML = `<div class="page-title">Marketing</div>
    <div class="tabs">${ABAS.map(([k, l]) => `<button class="chip sm ${MK.aba === k ? 'on' : ''}" onclick="CP.mk.aba('${k}')">${l}</button>`).join('')}</div>
    <div id="mk-corpo"></div>`;
  ({ acoes: listaAcoes, calendario, tarefas: todasTarefas, fornecedores })[MK.aba]();
}
mk.aba = a => { MK.aba = a; desenhar(); $('scroll').scrollTop = 0; };

/* ============ lista de ações ============ */
function listaAcoes() {
  const hj = hoje();
  $('mk-corpo').innerHTML = `<div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="CP.mk.editarAcao()"><i class="ti ti-plus"></i> Nova ação</button></div>` +
    acoesMkt().map(a => {
      const t = D.tarefas.filter(x => x.acao_id === a.id), tf = t.filter(x => x.status === 'feito').length;
      const atrasadas = t.filter(x => x.status !== 'feito' && x.prazo && x.prazo < hj).length;
      const p = D.posts.filter(x => x.acao_id === a.id), pp = p.filter(x => x.status === 'publicado').length;
      const prev = soma(D.orc.filter(x => x.acao_id === a.id && x.status !== 'cancelado'), 'valor_previsto');
      return `<div class="card" style="cursor:pointer" onclick="CP.mk.abrir('${a.id}')">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
          <div><div class="in" style="font-size:16px;white-space:normal">${esc(a.nome)}</div>
          <div class="is">${label(TIPOS_ACAO, a.tipo)} · ${periodo(a)}</div></div>
          <span class="badge ${COR_ACAO[a.status]}">${label(STATUS_ACAO, a.status)}</span></div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:13px;color:var(--text2)">
          <span><i class="ti ti-checkbox"></i> ${tf}/${t.length} tarefas${atrasadas ? ` <b style="color:var(--c5)">(${atrasadas} atrasada${atrasadas > 1 ? 's' : ''})</b>` : ''}</span>
          <span><i class="ti ti-photo"></i> ${pp}/${p.length} posts</span>
          ${prev ? `<span><i class="ti ti-coin"></i> ${brl(prev)}</span>` : ''}
        </div>
        ${t.length ? `<div class="prog" style="height:6px"><div class="pf" style="width:${tf / t.length * 100}%;background:var(--c2)"></div></div>` : ''}
      </div>`;
    }).join('');
}

/* ============ página da ação ============ */
mk.abrir = id => { MK.acaoId = id; MK.acaoAba = 'geral'; desenhar(); $('scroll').scrollTop = 0; };
mk.voltar = () => { MK.acaoId = null; desenhar(); };
mk.acaoAba = a => { MK.acaoAba = a; paginaAcao(); };

function paginaAcao() {
  const a = acao(MK.acaoId);
  if (!a) { MK.acaoId = null; return desenhar(); }
  const ABAS = [['geral', 'Visão geral'], ['tarefas', 'Tarefas'], ['posts', 'Posts'], ['orcamento', 'Orçamento']];
  $('view').innerHTML = `
    <div class="sec" style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
      <button class="iconbtn" onclick="CP.mk.voltar()"><i class="ti ti-arrow-left"></i></button>
      <div style="flex:1;min-width:0"><div style="font-family:Lora,serif;font-size:19px;font-weight:600;line-height:1.2">${esc(a.nome)}</div>
      <div class="is">${label(TIPOS_ACAO, a.tipo)} · ${periodo(a)}</div></div>
      <button class="iconbtn" onclick="CP.mk.editarAcao('${a.id}')"><i class="ti ti-pencil"></i></button>
    </div>
    <div class="tabs" style="padding-top:6px">${STATUS_ACAO.map(([k, l]) => `<button class="chip sm ${a.status === k ? 'on' : ''}" onclick="CP.mk.statusAcao('${k}')">${l}</button>`).join('')}</div>
    <div class="tabs">${ABAS.map(([k, l]) => `<button class="chip ${MK.acaoAba === k ? 'on' : ''}" onclick="CP.mk.acaoAba('${k}')">${l}</button>`).join('')}</div>
    <div id="mk-acao"></div>`;
  ({ geral: acaoGeral, tarefas: acaoTarefas, posts: acaoPosts, orcamento: acaoOrcamento })[MK.acaoAba](a);
}
mk.statusAcao = async st => {
  await q(sb.from('acoes').update({ status: st }).eq('id', MK.acaoId));
  acao(MK.acaoId).status = st;
  paginaAcao();
};

async function acaoGeral(a) {
  const prev = soma(D.orc.filter(x => x.acao_id === a.id && x.status !== 'cancelado'), 'valor_previsto');
  const gasto = soma(D.gastos.filter(x => x.acao_id === a.id), 'valor');
  $('mk-acao').innerHTML = `
    <div class="card">
      <div class="card-title"><i class="ti ti-flag"></i> Plano</div>
      ${a.objetivo ? `<div class="is">Objetivo</div><div style="font-size:14px;margin-bottom:10px">${esc(a.objetivo)}</div>` : ''}
      ${a.publico ? `<div class="is">Público</div><div style="font-size:14px;margin-bottom:10px">${esc(a.publico)}</div>` : ''}
      ${a.mensagem ? `<div class="is">Mensagem central</div><div style="font-size:14px;margin-bottom:10px;font-style:italic">"${esc(a.mensagem)}"</div>` : ''}
      ${a.responsavel ? `<div class="is">Responsável: ${esc(a.responsavel)}</div>` : ''}
      ${!a.objetivo && !a.publico && !a.mensagem ? `<div class="empty" style="padding:6px">Toque no lápis para preencher objetivo, público e mensagem.</div>` : ''}
    </div>
    <div class="card" id="mk-result"><div class="card-title"><i class="ti ti-chart-bar"></i> Resultados</div><div class="loading" style="padding:10px">Carregando…</div></div>
    <div class="card">
      <div class="card-title"><i class="ti ti-coin"></i> Orçamento</div>
      <div class="row"><span class="muted">Previsto</span><span>${brl(prev)}</span></div>
      <div class="row"><span class="muted">Gasto lançado no financeiro</span><span>${brl(gasto)}</span></div>
      ${prev ? `<div class="prog"><div class="pf" style="width:${Math.min(100, gasto / prev * 100)}%;background:${gasto > prev ? 'var(--c5)' : 'var(--c1)'}"></div></div>` : ''}
    </div>`;
  // resultados de vendas: desconto ligado à ação e/ou coleção ligada
  const vendas = await q(sb.from('v_vendas').select('id,total,desconto_valor,cliente_id,cancelada').eq('acao_id', a.id).range(0, 9999));
  const ok = vendas.filter(v => !v.cancelada);
  let col = null;
  if (a.colecao) {
    const itens = await q(sb.from('venda_itens').select('qtd,preco_unit,venda_id,vendas!inner(cancelada)').eq('colecao', a.colecao).range(0, 9999));
    const ok2 = itens.filter(i => !i.vendas?.cancelada);
    col = { pecas: soma(ok2, 'qtd'), valor: ok2.reduce((s, i) => s + i.qtd * i.preco_unit, 0) };
  }
  const n = ok.length, meta = a.meta_vendas;
  $('mk-result').innerHTML = `<div class="card-title"><i class="ti ti-chart-bar"></i> Resultados</div>
    ${a.usa_em_vendas || n ? `<div class="row"><span class="muted">Vendas com esta ação</span><span>${n}${meta ? ` de ${meta}` : ''}</span></div>
      ${meta ? `<div class="prog" style="margin-bottom:8px"><div class="pf" style="width:${Math.min(100, n / meta * 100)}%"></div></div>` : ''}
      <div class="row"><span class="muted">Faturamento</span><span>${brl(soma(ok, 'total'))}</span></div>
      <div class="row"><span class="muted">Descontos concedidos</span><span>${brl(soma(ok, 'desconto_valor'))}</span></div>` : ''}
    ${col ? `<div class="row"><span class="muted">Peças da coleção "${esc(a.colecao)}" vendidas</span><span>${col.pecas}</span></div>
      <div class="row"><span class="muted">Valor das peças da coleção (antes do desconto)</span><span>${brl(col.valor)}</span></div>` : ''}
    ${!a.usa_em_vendas && !n && !col ? `<div class="is">Esta ação não gera vendas diretas. ${a.tipo === 'capsula' ? 'Ligue uma coleção no lápis para medir as peças vendidas.' : 'O resultado aparece no aquecimento das outras ações.'}</div>` : ''}`;
}

mk.editarAcao = id => {
  const a = id ? acao(id) : { tipo: 'campanha', status: 'planejada', ativo: true, usa_em_vendas: false };
  const cols = [...new Set(S.produtos.map(p => p.colecao).filter(Boolean))];
  abrirModal(`<h3>${id ? 'Editar ação' : 'Nova ação'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome</label><input id="ea-nome" value="${esc(a.nome)}"></div>
    <div class="r2">
      <div class="field"><label>Tipo</label><select id="ea-tipo">${TIPOS_ACAO.map(([v, l]) => `<option value="${v}" ${a.tipo === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Responsável</label><input id="ea-resp" value="${esc(a.responsavel)}"></div>
    </div>
    <div class="r2">
      <div class="field"><label>Início</label><input id="ea-ini" type="date" value="${a.inicio || ''}"></div>
      <div class="field"><label>Fim</label><input id="ea-fim" type="date" value="${a.fim || ''}"></div>
    </div>
    <div class="field"><label>Objetivo</label><textarea id="ea-obj">${esc(a.objetivo)}</textarea></div>
    <div class="field"><label>Público</label><textarea id="ea-pub">${esc(a.publico)}</textarea></div>
    <div class="field"><label>Mensagem central</label><textarea id="ea-msg">${esc(a.mensagem)}</textarea></div>
    <div class="r2">
      <div class="field"><label>Meta de vendas</label><input id="ea-meta" inputmode="numeric" value="${a.meta_vendas ?? ''}"></div>
      <div class="field"><label>Desconto padrão (%)</label><input id="ea-desc" inputmode="decimal" value="${inputNum(a.desconto_padrao)}"></div>
    </div>
    <div class="field"><label>Coleção ligada (opcional)</label><input id="ea-col" list="ea-col-l" value="${esc(a.colecao)}"><datalist id="ea-col-l">${cols.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <span class="hint">Use o mesmo nome da coleção dos produtos para medir as peças vendidas (ex.: cápsulas).</span></div>
    <div class="toggle" onclick="CP.mk.tg('ea-vendas')"><span>Aparece como origem de desconto nas vendas</span><span id="ea-vendas" data-on="${a.usa_em_vendas ? 1 : 0}">${sw(a.usa_em_vendas)}</span></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarAcao('${id || ''}')">Salvar</button></div>`);
};
mk.tg = elId => { const el = $(elId); const on = el.dataset.on !== '1'; el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on); };
mk.salvarAcao = async id => {
  const o = {
    nome: $('ea-nome').value.trim(), tipo: $('ea-tipo').value, responsavel: $('ea-resp').value.trim() || null,
    inicio: $('ea-ini').value || null, fim: $('ea-fim').value || null,
    objetivo: $('ea-obj').value.trim() || null, publico: $('ea-pub').value.trim() || null, mensagem: $('ea-msg').value.trim() || null,
    meta_vendas: $('ea-meta').value.trim() ? parseInt($('ea-meta').value, 10) : null,
    desconto_padrao: $('ea-desc').value.trim() ? r2(num($('ea-desc').value)) : null,
    colecao: $('ea-col').value.trim() || null, usa_em_vendas: $('ea-vendas').dataset.on === '1',
  };
  if (!o.nome) return toast('Informe o nome', true);
  if (id) await q(sb.from('acoes').update(o).eq('id', id));
  else { const n = await q(sb.from('acoes').insert(o).select('id').single()); MK.acaoId = n.id; MK.acaoAba = 'geral'; }
  fecharModal(); toast('Ação salva');
  await telaMarketing();
};

/* ============ tarefas ============ */
function linhaTarefa(t, mostrarAcao = false) {
  const atrasada = t.status !== 'feito' && t.prazo && t.prazo < hoje();
  const feito = t.status === 'feito';
  return `<div class="item">
    <button class="delbtn" style="color:${feito ? 'var(--c2)' : 'var(--text3)'};font-size:22px" onclick="CP.mk.tgTarefa('${t.id}')"><i class="ti ti-${feito ? 'circle-check-filled' : t.status === 'fazendo' ? 'progress' : 'circle'}"></i></button>
    <div class="im" style="cursor:pointer" onclick="CP.mk.tarefa('${t.id}')">
      <div class="in" style="white-space:normal;${feito ? 'text-decoration:line-through;color:var(--text3)' : ''}">${esc(t.titulo)}</div>
      <div class="is">${mostrarAcao ? esc(acao(t.acao_id)?.nome || '') + ' · ' : ''}${t.prazo ? `<span style="${atrasada ? 'color:var(--c5);font-weight:600' : ''}">${atrasada ? 'atrasada · ' : ''}${dataBR(t.prazo)}</span>` : 'sem prazo'}${t.responsavel ? ' · ' + esc(t.responsavel) : ''}${t.status === 'fazendo' ? ' · <span class="badge bb">fazendo</span>' : ''}</div>
    </div></div>`;
}
function acaoTarefas(a) {
  const ts = D.tarefas.filter(t => t.acao_id === a.id);
  const abertas = ts.filter(t => t.status !== 'feito'), feitas = ts.filter(t => t.status === 'feito');
  $('mk-acao').innerHTML = `<div class="sec" style="display:flex;gap:8px;margin-bottom:12px">
      <input class="inp" id="nt-titulo" placeholder="Nova tarefa" onkeydown="if(event.key==='Enter')CP.mk.addTarefa()">
      <button class="iconbtn" style="width:46px;height:46px;background:var(--c1);color:#fff;border:none" onclick="CP.mk.addTarefa()"><i class="ti ti-plus"></i></button></div>
    <div class="card">${abertas.length ? abertas.map(t => linhaTarefa(t)).join('') : '<div class="empty">Nenhuma tarefa em aberto.</div>'}</div>
    ${feitas.length ? `<div class="card"><div class="card-title">Feitas (${feitas.length})</div>${feitas.map(t => linhaTarefa(t)).join('')}</div>` : ''}`;
}
mk.addTarefa = async () => {
  const titulo = $('nt-titulo').value.trim();
  if (!titulo) return;
  const t = await q(sb.from('acao_tarefas').insert({ acao_id: MK.acaoId, titulo }).select().single());
  D.tarefas.push(t);
  acaoTarefas(acao(MK.acaoId));
  $('nt-titulo').focus();
};
mk.tgTarefa = async id => {
  const t = D.tarefas.find(x => x.id === id);
  const st = t.status === 'feito' ? 'a_fazer' : 'feito';
  await q(sb.from('acao_tarefas').update({ status: st }).eq('id', id));
  t.status = st;
  MK.acaoId ? acaoTarefas(acao(MK.acaoId)) : todasTarefas();
};
mk.tarefa = id => {
  const t = D.tarefas.find(x => x.id === id);
  abrirModal(`<h3>Tarefa<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Tarefa</label><input id="et-titulo" value="${esc(t.titulo)}"></div>
    <div class="r2">
      <div class="field"><label>Prazo</label><input id="et-prazo" type="date" value="${t.prazo || ''}"></div>
      <div class="field"><label>Responsável</label><input id="et-resp" value="${esc(t.responsavel)}"></div>
    </div>
    <div class="field"><label>Situação</label><select id="et-status">${STATUS_TAREFA.map(([v, l]) => `<option value="${v}" ${t.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label>Observações</label><textarea id="et-obs">${esc(t.obs)}</textarea></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarTarefa('${id}')">Salvar</button>
    <button class="btn-danger" onclick="CP.mk.apagarTarefa('${id}')">Excluir tarefa</button></div>`);
};
mk.salvarTarefa = async id => {
  const o = { titulo: $('et-titulo').value.trim(), prazo: $('et-prazo').value || null, responsavel: $('et-resp').value.trim() || null, status: $('et-status').value, obs: $('et-obs').value.trim() || null };
  if (!o.titulo) return toast('Informe a tarefa', true);
  await q(sb.from('acao_tarefas').update(o).eq('id', id));
  Object.assign(D.tarefas.find(x => x.id === id), o);
  fecharModal();
  MK.acaoId ? acaoTarefas(acao(MK.acaoId)) : todasTarefas();
};
mk.apagarTarefa = async id => {
  if (!confirm('Excluir esta tarefa?')) return;
  await q(sb.from('acao_tarefas').delete().eq('id', id));
  D.tarefas = D.tarefas.filter(x => x.id !== id);
  fecharModal();
  MK.acaoId ? acaoTarefas(acao(MK.acaoId)) : todasTarefas();
};
function todasTarefas() {
  const ab = D.tarefas.filter(t => t.status !== 'feito' && acao(t.acao_id));
  const hj = hoje(), em7 = somaDias(hj, 7);
  const grupos = [
    ['Atrasadas', ab.filter(t => t.prazo && t.prazo < hj)],
    ['Próximos 7 dias', ab.filter(t => t.prazo && t.prazo >= hj && t.prazo <= em7)],
    ['Depois', ab.filter(t => t.prazo && t.prazo > em7)],
    ['Sem prazo', ab.filter(t => !t.prazo)],
  ].filter(([, l]) => l.length);
  $('mk-corpo').innerHTML = grupos.length ? grupos.map(([g, l]) => `<div class="card"><div class="card-title" ${g === 'Atrasadas' ? 'style="color:var(--c5)"' : ''}>${g} (${l.length})</div>${l.map(t => linhaTarefa(t, true)).join('')}</div>`).join('')
    : '<div class="card"><div class="empty">Nenhuma tarefa em aberto. 🎉</div></div>';
}
function somaDias(d, n) {
  const dt = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n);
  return dt.toLocaleDateString('sv-SE');
}

/* ============ posts ============ */
function cardPost(p, mostrarAcao = false) {
  return `<div class="item click" onclick="CP.mk.post('${p.id}')">
    <div style="width:36px;height:36px;border-radius:10px;background:var(--surface2);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--c1)"><i class="ti ti-${ICONE_CANAL[p.canal] || 'dots'}" style="font-size:19px"></i></div>
    <div class="im"><div class="in" style="white-space:normal">${esc(p.titulo)}</div>
      <div class="is">${label(CANAIS_POST, p.canal)}${p.hora ? ' · ' + esc(p.hora) : ''}${mostrarAcao ? ' · ' + esc(acao(p.acao_id)?.nome || '') : ''}</div></div>
    <span class="badge ${COR_POST[p.status]}">${label(STATUS_POST, p.status)}</span></div>`;
}
function porData(posts, mostrarAcao) {
  const grupos = {};
  posts.forEach(p => (grupos[p.data || ''] = grupos[p.data || ''] || []).push(p));
  const chaves = Object.keys(grupos).sort((a, b) => (a || '9') < (b || '9') ? -1 : 1);
  return chaves.map(k => `<div class="is" style="text-transform:uppercase;letter-spacing:.5px;padding:10px 0 2px">${k ? diaSemana(k) + ' · ' + dataBR(k) : 'Sem data definida'}</div>${grupos[k].map(p => cardPost(p, mostrarAcao)).join('')}`).join('');
}
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaSemana = d => DIAS[new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).getDay()];

function acaoPosts(a) {
  const ps = D.posts.filter(p => p.acao_id === a.id);
  $('mk-acao').innerHTML = `<div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="CP.mk.post(null,'${a.id}')"><i class="ti ti-plus"></i> Novo post</button></div>
    <div class="card">${ps.length ? porData(ps) : '<div class="empty">Nenhum post planejado.</div>'}</div>`;
}
let calAberto = false;
function calendario() {
  // na primeira vez, se o mês atual não tem post, abre no próximo mês que tem
  const comData = D.posts.filter(p => p.data && acao(p.acao_id)).map(p => p.data).sort();
  if (!calAberto) {
    calAberto = true;
    if (!comData.some(d => d.startsWith(MK.mes))) { const prox = comData.find(d => d >= MK.mes + '-01'); if (prox) MK.mes = prox.slice(0, 7); }
  }
  const ini = MK.mes + '-01', fim = fimMes(MK.mes);
  const proximo = comData.find(d => d > fim), anterior = comData.filter(d => d < ini).at(-1);
  const ps = D.posts.filter(p => p.data && p.data >= ini && p.data <= fim && (!MK.canal || p.canal === MK.canal) && acao(p.acao_id));
  const semData = D.posts.filter(p => !p.data && (!MK.canal || p.canal === MK.canal)).length;
  const pub = ps.filter(p => p.status === 'publicado').length;
  $('mk-corpo').innerHTML = `<div class="sec" style="display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:10px">
      <button class="iconbtn" onclick="CP.mk.mes(-1)"><i class="ti ti-chevron-left"></i></button>
      <b style="font-family:Lora,serif;font-size:16px;min-width:150px;text-align:center;text-transform:capitalize">${mesNome(MK.mes)}</b>
      <button class="iconbtn" onclick="CP.mk.mes(1)"><i class="ti ti-chevron-right"></i></button></div>
    <div class="tabs"><button class="chip sm ${!MK.canal ? 'on' : ''}" onclick="CP.mk.canal('')">Todos</button>${CANAIS_POST.map(([v, l]) => `<button class="chip sm ${MK.canal === v ? 'on' : ''}" onclick="CP.mk.canal('${v}')">${l}</button>`).join('')}</div>
    <div class="sec" style="display:flex;gap:8px;margin-bottom:12px">
      <div class="seg"><button class="${MK.vista === 'grade' ? 'on' : ''}" onclick="CP.mk.vista('grade')"><i class="ti ti-calendar-month"></i> Calendário</button><button class="${MK.vista !== 'grade' ? 'on' : ''}" onclick="CP.mk.vista('lista')"><i class="ti ti-list"></i> Lista</button></div>
      <button class="btn-sec" style="flex:1" onclick="CP.mk.post(null,null,'${MK.vista === 'grade' && MK.dia && MK.dia.startsWith(MK.mes) ? MK.dia : ''}')"><i class="ti ti-plus"></i> Novo post</button></div>
    ${MK.vista === 'grade' ? grade(ps) : ''}
    <div class="card"><div class="card-title">${MK.vista === 'grade' && MK.dia && MK.dia.startsWith(MK.mes) ? `${diaSemana(MK.dia)} · ${dataBR(MK.dia)}` : `${ps.length} post${ps.length === 1 ? '' : 's'} · ${pub} publicado${pub === 1 ? '' : 's'}`}</div>${MK.vista === 'grade' && MK.dia && MK.dia.startsWith(MK.mes) ? (ps.filter(p => p.data === MK.dia).map(p => cardPost(p, true)).join('') || '<div class="empty">Nenhum post neste dia.</div>') : ps.length ? porData(ps, true) : `<div class="empty">Nenhum post neste mês.${proximo ? `<br><button class="btn-link" onclick="CP.mk.irMes('${proximo.slice(0, 7)}')">Ir para o próximo: ${mesNome(proximo.slice(0, 7))}</button>` : anterior ? `<br><button class="btn-link" onclick="CP.mk.irMes('${anterior.slice(0, 7)}')">Voltar para ${mesNome(anterior.slice(0, 7))}</button>` : ''}</div>`}</div>
    ${semData ? `<div class="sec"><button class="btn-link" onclick="CP.mk.semData()">Ver ${semData} post${semData === 1 ? '' : 's'} sem data definida</button></div>` : ''}`;
}
mk.mes = n => { MK.mes = somaMes(MK.mes, n); MK.dia = null; calendario(); };
mk.irMes = m => { MK.mes = m; MK.dia = null; calendario(); };
mk.vista = v => { MK.vista = v; MK.dia = null; try { localStorage.setItem('cp-cal-vista', v); } catch (e) {} calendario(); };
mk.dia = d => { MK.dia = MK.dia === d ? null : d; calendario(); };

// grade do mês, como um calendário de parede
function grade(ps) {
  const y = Number(MK.mes.slice(0, 4)), m = Number(MK.mes.slice(5, 7));
  const primeiro = new Date(y, m - 1, 1).getDay(), dias = new Date(y, m, 0).getDate(), hj = hoje();
  const cel = [];
  for (let i = 0; i < primeiro; i++) cel.push('<div class="cal-dia vazio"></div>');
  for (let d = 1; d <= dias; d++) {
    const data = `${MK.mes}-${String(d).padStart(2, '0')}`;
    const doDia = ps.filter(p => p.data === data);
    cel.push(`<div class="cal-dia${data === hj ? ' hoje' : ''}${MK.dia === data ? ' sel' : ''}${doDia.length ? ' tem' : ''}" onclick="CP.mk.dia('${data}')">
      <div class="cal-num">${d}</div>
      ${doDia.slice(0, 3).map(p => `<div class="cal-post ${COR_POST[p.status]}"><i class="ti ti-${ICONE_CANAL[p.canal] || 'dots'}"></i> ${esc(p.titulo)}</div>`).join('')}
      ${doDia.length > 3 ? `<div class="cal-mais">+${doDia.length - 3}</div>` : ''}
    </div>`);
  }
  return `<div class="card" style="padding:10px">
    <div class="cal-grid cal-sem">${DIAS.map(d => `<div>${d}</div>`).join('')}</div>
    <div class="cal-grid">${cel.join('')}</div>
    <div class="is" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${STATUS_POST.map(([v, l]) => `<span class="badge ${COR_POST[v]}">${l}</span>`).join('')}</div>
  </div>`;
}
mk.canal = c => { MK.canal = c; calendario(); };
mk.semData = () => {
  const ps = D.posts.filter(p => !p.data && (!MK.canal || p.canal === MK.canal) && acao(p.acao_id));
  abrirModal(`<h3>Posts sem data<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3><div class="card" style="margin:0">${ps.map(p => cardPost(p, true)).join('')}</div>`);
};

const linkar = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--c1);word-break:break-all">$1</a>');
mk.post = (id, acaoId, data) => {
  const p = id ? D.posts.find(x => x.id === id) : { acao_id: acaoId || MK.acaoId || '', canal: 'feed', status: 'ideia', data: data || null };
  const st = p.status;
  abrirModal(`<h3>${id ? 'Post' : 'Novo post'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Título / ideia</label><input id="ep-titulo" value="${esc(p.titulo)}"></div>
    <div class="field"><label>Ação</label><select id="ep-acao">${acoesMkt().map(a => `<option value="${a.id}" ${p.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="r2">
      <div class="field"><label>Data</label><input id="ep-data" type="date" value="${p.data || ''}"></div>
      <div class="field"><label>Horário</label><input id="ep-hora" type="time" value="${esc(p.hora)}"></div>
    </div>
    <div class="field"><label>Canal</label></div>
    <div class="chips" id="ep-canal">${CANAIS_POST.map(([v, l]) => `<button class="chip sm ${p.canal === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-canal',this)">${l}</button>`).join('')}</div>
    <div class="field"><label>Situação</label></div>
    <div class="chips" id="ep-status">${STATUS_POST.map(([v, l]) => `<button class="chip sm ${st === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-status',this)">${l}</button>`).join('')}</div>
    <div class="field"><label>Links de referência (um por linha)</label><textarea id="ep-ref" placeholder="https://www.instagram.com/p/…">${esc(p.referencias)}</textarea>
      ${p.referencias ? `<div style="font-size:12px;margin-top:4px">${p.referencias.split('\n').filter(Boolean).map(linkar).join('<br>')}</div>` : ''}</div>
    <div class="field"><label>Roteiro</label><textarea id="ep-roteiro" style="min-height:110px">${esc(p.roteiro)}</textarea></div>
    <div class="field"><label>Legenda <span id="ep-cont" style="float:right;font-weight:400">${(p.legenda || '').length}/2200</span></label><textarea id="ep-legenda" style="min-height:110px" oninput="document.getElementById('ep-cont').textContent=this.value.length+'/2200'">${esc(p.legenda)}</textarea></div>
    <div class="field"><label>Chamada final (CTA)</label><input id="ep-cta" value="${esc(p.cta)}" placeholder="Ex.: Entre na lista VIP pelo link da bio"></div>
    <div class="field"><label>Link das fotos e vídeos</label><input id="ep-arq" value="${esc(p.arquivos_link)}" placeholder="Pasta do Drive"></div>
    <div class="field"><label>Link do post publicado</label><input id="ep-pub" value="${esc(p.publicado_link)}"></div>
    <div class="r2">
      <div class="field"><label>Responsável</label><input id="ep-resp" value="${esc(p.responsavel)}"></div>
      <div class="field"><label>Observação</label><input id="ep-obs" value="${esc(p.obs)}"></div>
    </div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarPost('${id || ''}')">Salvar</button>
      ${id ? `<button class="btn-sec" onclick="CP.mk.duplicarPost('${id}')">Duplicar post</button><button class="btn-danger" onclick="CP.mk.apagarPost('${id}')">Excluir post</button>` : ''}</div>`);
};
mk.escolher = (grupo, el) => { document.querySelectorAll(`#${grupo} .chip`).forEach(c => c.classList.remove('on')); el.classList.add('on'); };
const escolhido = g => document.querySelector(`#${g} .chip.on`)?.dataset.v;
function lerPost() {
  return {
    titulo: $('ep-titulo').value.trim(), acao_id: $('ep-acao').value, data: $('ep-data').value || null, hora: $('ep-hora').value || null,
    canal: escolhido('ep-canal') || 'feed', status: escolhido('ep-status') || 'ideia',
    referencias: $('ep-ref').value.trim() || null, roteiro: $('ep-roteiro').value.trim() || null, legenda: $('ep-legenda').value.trim() || null,
    cta: $('ep-cta').value.trim() || null, arquivos_link: $('ep-arq').value.trim() || null, publicado_link: $('ep-pub').value.trim() || null,
    responsavel: $('ep-resp').value.trim() || null, obs: $('ep-obs').value.trim() || null,
  };
}
function redesenharPosts() { MK.acaoId ? (MK.acaoAba === 'posts' ? acaoPosts(acao(MK.acaoId)) : paginaAcao()) : calendario(); }
mk.salvarPost = async id => {
  const o = lerPost();
  if (!o.titulo) return toast('Informe o título', true);
  if (!o.acao_id) return toast('Escolha a ação', true);
  if (id) { await q(sb.from('posts').update(o).eq('id', id)); Object.assign(D.posts.find(x => x.id === id), o); }
  else D.posts.push(await q(sb.from('posts').insert(o).select().single()));
  D.posts.sort((a, b) => (a.data || '9') < (b.data || '9') ? -1 : 1);
  fecharModal(); toast('Post salvo'); redesenharPosts();
};
mk.duplicarPost = async id => {
  const o = lerPost();
  o.titulo = o.titulo + ' (cópia)'; o.status = 'ideia'; o.publicado_link = null;
  const n = await q(sb.from('posts').insert(o).select().single());
  D.posts.push(n);
  toast('Post duplicado'); mk.post(n.id);
};
mk.apagarPost = async id => {
  if (!confirm('Excluir este post?')) return;
  await q(sb.from('posts').delete().eq('id', id));
  D.posts = D.posts.filter(x => x.id !== id);
  fecharModal(); redesenharPosts();
};

/* ============ orçamento e contratações ============ */
function acaoOrcamento(a) {
  const its = D.orc.filter(o => o.acao_id === a.id);
  const ativos = its.filter(o => o.status !== 'cancelado');
  const gasto = soma(D.gastos.filter(x => x.acao_id === a.id), 'valor');
  const forn = id => D.forn.find(f => f.id === id);
  $('mk-acao').innerHTML = `<div class="metrics">
      <div class="metric mp"><div class="ml">Previsto</div><div class="mv">${brl(soma(ativos, 'valor_previsto'))}</div></div>
      <div class="metric mb"><div class="ml">Contratado</div><div class="mv">${brl(soma(ativos.filter(o => o.status !== 'previsto'), 'valor_previsto'))}</div></div>
      <div class="metric mg"><div class="ml">Gasto real</div><div class="mv">${brl(gasto)}</div></div></div>
    <div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="CP.mk.orc(null)"><i class="ti ti-plus"></i> Novo item / contratação</button></div>
    <div class="card">${its.length ? its.map(o => `<div class="item click" onclick="CP.mk.orc('${o.id}')"><div class="im">
        <div class="in" style="white-space:normal">${esc(o.item)}</div>
        <div class="is">${o.fornecedor_id ? esc(forn(o.fornecedor_id)?.nome || '') + ' · ' : ''}<span class="badge ${{ previsto: 'bgr', contratado: 'bb', pago: 'bg', cancelado: 'br' }[o.status]}">${label(STATUS_ORC, o.status)}</span>${o.lancamento_id ? ' <span class="badge bp">no financeiro</span>' : ''}</div></div>
        <div class="iv">${brl(o.valor_previsto)}</div></div>`).join('') : '<div class="empty">Nenhum item de orçamento.</div>'}</div>
    <div class="is" style="padding:0 20px">"Gasto real" soma as despesas do financeiro ligadas a esta ação.</div>`;
}
mk.orc = id => {
  const o = id ? D.orc.find(x => x.id === id) : { status: 'previsto', valor_previsto: 0 };
  abrirModal(`<h3>${id ? 'Item do orçamento' : 'Novo item'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Item / serviço</label><input id="eo-item" value="${esc(o.item)}"></div>
    <div class="r2">
      <div class="field"><label>Valor (R$)</label><input id="eo-valor" inputmode="decimal" value="${inputNum(o.valor_previsto)}"></div>
      <div class="field"><label>Situação</label><select id="eo-status">${STATUS_ORC.map(([v, l]) => `<option value="${v}" ${o.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>Fornecedor</label><select id="eo-forn"><option value="">Nenhum</option>${D.forn.filter(f => f.ativo).map(f => `<option value="${f.id}" ${o.fornecedor_id === f.id ? 'selected' : ''}>${esc(f.nome)}${f.servico ? ' · ' + esc(f.servico) : ''}</option>`).join('')}</select>
      <span class="hint">Cadastre fornecedores em Marketing → Fornecedores.</span></div>
    <div class="field"><label>O que foi combinado (entregas, prazos, direito de imagem)</label><textarea id="eo-entregas">${esc(o.entregas)}</textarea></div>
    <div class="field"><label>Observação</label><input id="eo-obs" value="${esc(o.obs)}"></div>
    ${id && !o.lancamento_id ? `<div class="card" style="margin:6px 0 0;padding:12px"><div class="is" style="margin-bottom:8px">Lançar este valor como despesa no financeiro (categoria Marketing, ligada à ação):</div>
      <div class="r2"><input class="inp" id="eo-venc" type="date" value="${hoje()}"><button class="btn-sec" onclick="CP.mk.lancarOrc('${id}')">Lançar</button></div></div>` : ''}
    ${o.lancamento_id ? '<div class="info" style="margin-top:6px">Já lançado no financeiro.</div>' : ''}
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarOrc('${id || ''}')">Salvar</button>
    ${id ? `<button class="btn-danger" onclick="CP.mk.apagarOrc('${id}')">Excluir item</button>` : ''}</div>`);
};
function lerOrc() {
  return { item: $('eo-item').value.trim(), valor_previsto: r2(num($('eo-valor').value)), status: $('eo-status').value, fornecedor_id: $('eo-forn').value || null, entregas: $('eo-entregas').value.trim() || null, obs: $('eo-obs').value.trim() || null };
}
mk.salvarOrc = async id => {
  const o = lerOrc();
  if (!o.item) return toast('Informe o item', true);
  if (id) { await q(sb.from('acao_orcamento').update(o).eq('id', id)); Object.assign(D.orc.find(x => x.id === id), o); }
  else D.orc.push(await q(sb.from('acao_orcamento').insert({ ...o, acao_id: MK.acaoId }).select().single()));
  fecharModal(); toast('Item salvo'); acaoOrcamento(acao(MK.acaoId));
};
mk.lancarOrc = async id => {
  const o = { ...D.orc.find(x => x.id === id), ...lerOrc() };
  if (!(o.valor_previsto > 0)) return toast('Informe o valor do item', true);
  const cat = (S.categorias || []).find(c => c.nome === 'Marketing');
  const l = await q(sb.from('lancamentos').insert({
    tipo: 'saida', origem: 'manual', descricao: o.item, valor: o.valor_previsto, data_vencimento: $('eo-venc').value || hoje(),
    categoria_id: cat?.id || null, acao_id: MK.acaoId, status: 'em_aberto',
  }).select('id').single());
  const upd = { ...lerOrc(), lancamento_id: l.id, status: o.status === 'previsto' ? 'contratado' : o.status };
  await q(sb.from('acao_orcamento').update(upd).eq('id', id));
  Object.assign(D.orc.find(x => x.id === id), upd);
  fecharModal(); toast('Lançado no financeiro (em aberto)');
  await telaMarketing();
};
mk.apagarOrc = async id => {
  if (!confirm('Excluir este item? Se ele já foi lançado no financeiro, o lançamento continua lá.')) return;
  await q(sb.from('acao_orcamento').delete().eq('id', id));
  D.orc = D.orc.filter(x => x.id !== id);
  fecharModal(); acaoOrcamento(acao(MK.acaoId));
};

/* ============ fornecedores ============ */
function fornecedores() {
  $('mk-corpo').innerHTML = `<div class="sec" style="margin-bottom:12px"><button class="btn-sec" onclick="CP.mk.forn()"><i class="ti ti-plus"></i> Novo fornecedor</button></div>
    <div class="card">${D.forn.length ? D.forn.map(f => `<div class="item click" onclick="CP.mk.forn('${f.id}')"><div class="im"><div class="in">${esc(f.nome)}${f.ativo ? '' : ' <span class="badge bgr">inativo</span>'}</div>
      <div class="is">${esc(f.servico || '')}${f.telefone ? ' · ' + esc(fone(f.telefone)) : ''}${f.instagram ? ' · ' + esc(f.instagram) : ''}</div></div></div>`).join('') : '<div class="empty">Nenhum fornecedor ainda (fotógrafo, gráfica, buffet…).</div>'}</div>`;
}
mk.forn = id => {
  const f = id ? D.forn.find(x => x.id === id) : { ativo: true };
  abrirModal(`<h3>${id ? 'Fornecedor' : 'Novo fornecedor'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome</label><input id="ef-nome" value="${esc(f.nome)}"></div>
    <div class="field"><label>Serviço</label><input id="ef-serv" value="${esc(f.servico)}" placeholder="Fotógrafo, gráfica, buffet…"></div>
    <div class="r2">
      <div class="field"><label>Telefone</label><input id="ef-tel" inputmode="tel" value="${esc(fone(f.telefone))}"></div>
      <div class="field"><label>Instagram</label><input id="ef-ig" value="${esc(f.instagram)}"></div>
    </div>
    <div class="field"><label>Observações</label><textarea id="ef-obs">${esc(f.obs)}</textarea></div>
    <div class="toggle" onclick="CP.mk.tg('ef-ativo')"><span>Ativo</span><span id="ef-ativo" data-on="${f.ativo ? 1 : 0}">${sw(f.ativo)}</span></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarForn('${id || ''}')">Salvar</button></div>`);
};
mk.salvarForn = async id => {
  const o = { nome: $('ef-nome').value.trim(), servico: $('ef-serv').value.trim() || null, telefone: digitos($('ef-tel').value) || null, instagram: $('ef-ig').value.trim() || null, obs: $('ef-obs').value.trim() || null, ativo: $('ef-ativo').dataset.on === '1' };
  if (!o.nome) return toast('Informe o nome', true);
  if (id) { await q(sb.from('fornecedores').update(o).eq('id', id)); Object.assign(D.forn.find(x => x.id === id), o); }
  else D.forn.push(await q(sb.from('fornecedores').insert(o).select().single()));
  fecharModal(); toast('Fornecedor salvo'); fornecedores();
};
