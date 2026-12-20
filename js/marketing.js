import { sb, TIPOS_ACAO } from './config.js?v=31';
import { $, esc, brl, num, r2, inputNum, hoje, dataBR, mesNome, somaMes, fimMes, fone, digitos, label, toast, q, abrirModal, fecharModal, sw } from './ui.js?v=31';
import { S, CP, isAdmin } from './state.js?v=31';
import { img, enviarImagem, apagarArquivos } from './midia.js?v=31';
import { telaMercado } from './mercado.js?v=31';

const mk = (CP.mk = {});
const ls = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch (e) { return padrao; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

const MK = {
  aba: ls('cp-mk-aba', 'semana'),
  mes: hoje().slice(0, 7), semana: null,
  acaoId: null, acaoAba: 'geral',
  vista: ['mes', 'semana', 'canal', 'lista'].includes(ls('cp-cal-vista', 'mes')) ? ls('cp-cal-vista', 'mes') : 'mes',
  fAcoes: [], fCanal: '', fStatus: '', fPilar: '',
  acoesVista: ls('cp-acoes-vista', 'cartoes'), ano: null, mostrarConcluidas: false,
  cmpOrdem: 'inicio', cmpDesc: false,
  calTarefas: ls('cp-cal-tarefas', '') === '1',
  refAcao: '', refCat: '', resPeriodo: '90', resOrdem: 'eng', resDesc: true, previa: false,
  postAberto: null,          // id do post no painel lateral ('novo' para um post novo)
  novoPost: null,            // dados iniciais do post novo
};
const D = { tarefas: [], posts: [], orc: [], forn: [], gastos: [], pilares: [], vendas: null, imgs: [], refs: [], modelos: [], refCats: [], equipe: [] };

const CANAIS_POST = [['feed', 'Feed'], ['reels', 'Reels'], ['carrossel', 'Carrossel'], ['stories', 'Stories'], ['whatsapp', 'WhatsApp'], ['presencial', 'Presencial'], ['outro', 'Outro']];
const STATUS_POST = [['ideia', 'Ideia'], ['roteiro', 'Roteiro'], ['captacao', 'Captação'], ['edicao', 'Edição mídia'], ['design', 'Design'], ['agendado', 'Agendado'], ['publicado', 'Publicado']];
const STATUS_ACAO = [['planejada', 'Planejada'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída'], ['cancelada', 'Cancelada']];
const STATUS_TAREFA = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['feito', 'Feito']];
const STATUS_ORC = [['previsto', 'Previsto'], ['contratado', 'Contratado'], ['pago', 'Pago'], ['cancelado', 'Cancelado']];
const COR_POST = { ideia: 'bgr', roteiro: 'bb', captacao: 'ba', edicao: 'ba', design: 'ba', agendado: 'bp', publicado: 'bg' };
const COR_ACAO = { planejada: 'bgr', em_andamento: 'bb', concluida: 'bg', cancelada: 'br' };
const ICONE_CANAL = { feed: 'photo', reels: 'movie', carrossel: 'layout-cards', stories: 'circle-dashed', whatsapp: 'brand-whatsapp', presencial: 'users', outro: 'dots' };
const PALETA = ['#8a2433', '#2f6f8f', '#c07a1c', '#4f7d3a', '#7a4fa0', '#c0504d', '#1f8a7a', '#a0612f', '#5a6fb0', '#b0487a', '#6b7d2a', '#8a6d3b'];
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const acoesMkt = () => S.acoes.filter(a => a.tipo !== 'negociacao');
const acao = id => S.acoes.find(a => a.id === id);
const corAcao = id => acao(id)?.cor || '#8a6d3b';
const pilar = id => D.pilares.find(x => x.id === id);
// post pode não ter ação; só some se a ação dele foi apagada
const postOk = p => !p.acao_id || !!acao(p.acao_id);
const nomeAcao = p => acao(p.acao_id)?.nome || 'Sem ação';
const optSemAcao = sel => `<option value="" ${!sel ? 'selected' : ''}>Sem ação</option>`;
const acaoInicial = () => (MK.fAcoes[0] && MK.fAcoes[0] !== '-' ? MK.fAcoes[0] : '');
const pilaresAtivos = () => D.pilares.filter(x => x.ativo);
const imgsDe = id => D.imgs.filter(x => x.post_id === id).sort((a, b) => a.ordem - b.ordem);
const capa = id => imgsDe(id)[0];
const periodo = a => a.inicio ? `${dataBR(a.inicio)}${a.fim && a.fim !== a.inicio ? ' a ' + dataBR(a.fim) : ''}` : 'sem data';
const soma = (l, k) => l.reduce((s, x) => s + Number(x[k] || 0), 0);
const largo = () => window.matchMedia('(min-width:1000px)').matches;
const dt = d => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)));
const somaDias = (d, n) => { const x = dt(d); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const diaSemana = d => DIAS[dt(d).getDay()];
const inicioSemana = d => somaDias(d, -dt(d).getDay());
const atrasado = p => p.data && p.data < hoje() && !['agendado', 'publicado'].includes(p.status);
const pertoSemPronto = p => p.data && p.data >= hoje() && p.data <= somaDias(hoje(), 3) && ['ideia', 'roteiro'].includes(p.status);

async function carregar() {
  const [acoes, tarefas, posts, orc, forn, gastos, pilares, imgs, refs, modelos, refCats, equipe] = await Promise.all([
    q(sb.from('acoes').select('*').order('inicio', { nullsFirst: false }).range(0, 999)),
    q(sb.from('acao_tarefas').select('*').order('prazo', { nullsFirst: false }).range(0, 9999)),
    q(sb.from('posts').select('*').order('data', { nullsFirst: false }).order('hora').range(0, 9999)),
    q(sb.from('acao_orcamento').select('*').order('created_at').range(0, 9999)),
    q(sb.from('fornecedores').select('*').order('nome').range(0, 999)),
    q(sb.from('v_lancamentos').select('id,acao_id,valor,tipo,status_efetivo').not('acao_id', 'is', null).range(0, 9999)),
    q(sb.from('pilares').select('*').order('ordem').order('nome').range(0, 99)),
    q(sb.from('post_imagens').select('*').order('ordem').order('created_at').range(0, 99999)),
    q(sb.from('referencias').select('*').order('created_at', { ascending: false }).range(0, 9999)),
    q(sb.from('post_modelos').select('*').order('nome').range(0, 999)),
    q(sb.from('ref_categorias').select('*').order('ordem').order('nome').range(0, 999)),
    sb.rpc('equipe_marketing').then(r => r.data || []),
  ]);
  S.acoes = acoes;
  Object.assign(D, { tarefas, posts, orc, forn, pilares, imgs, refs, modelos, refCats, equipe, vendas: null, gastos: gastos.filter(g => g.tipo === 'saida' && g.status_efetivo !== 'cancelado') });
}
// vendas ligadas a ações (carrega uma vez, quando precisa)
async function vendasAcoes() {
  if (!D.vendas) D.vendas = (await q(sb.from('v_vendas').select('id,acao_id,total,desconto_valor,cliente_id,cancelada,data').not('acao_id', 'is', null).range(0, 99999))).filter(v => !v.cancelada);
  return D.vendas;
}

export async function telaMarketing() {
  $('view').innerHTML = '<div class="loading">Carregando…</div>';
  await carregar();
  desenhar();
}

/* ============ estrutura: menu lateral, conteúdo e painel ============ */
const MENU = [['semana', 'home', 'Semana'], ['calendario', 'calendar-month', 'Calendário'], ['producao', 'layout-kanban', 'Produção'], ['ideias', 'bulb', 'Ideias'], ['referencias', 'photo-heart', 'Referências'], ['acoes', 'speakerphone', 'Ações'], ['resultados', 'chart-bar', 'Resultados'], ['tarefas', 'checkbox', 'Tarefas'], ['mercado', 'chart-dots-3', 'Mercado'], ['fornecedores', 'address-book', 'Fornecedores']];

function desenhar() {
  if (!MENU.some(m => m[0] === MK.aba)) MK.aba = 'semana';
  const hj = hoje();
  const visiveis = D.posts.filter(postOk);
  const nAtras = visiveis.filter(atrasado).length;
  const nSemData = visiveis.filter(p => !p.data).length;
  const nHoje = visiveis.filter(p => p.data === hj).length;
  const tAtras = D.tarefas.filter(t => t.status !== 'feito' && t.prazo && t.prazo < hj && tarefaOk(t)).length;
  const badge = { calendario: nHoje ? `${nHoje} hoje` : '', producao: nAtras ? `${nAtras} atrasado${nAtras > 1 ? 's' : ''}` : '', tarefas: tAtras ? `${tAtras} atrasada${tAtras > 1 ? 's' : ''}` : '' };
  $('view').innerHTML = `<div class="mk-wrap ${MK.postAberto && largo() ? 'com-painel' : ''}">
    <aside class="mk-side">
      <div class="mk-side-tit">Marketing</div>
      ${MENU.map(([k, i, l]) => `<button class="mk-menu ${MK.aba === k && !MK.acaoId ? 'on' : ''}" onclick="CP.mk.aba('${k}')" title="${l}"><i class="ti ti-${i}"></i><span>${l}</span>${badge[k] ? `<em class="${k === 'calendario' ? '' : 'alerta'}">${badge[k]}</em>` : ''}</button>`).join('')}
      <button class="btn-go mk-side-novo" onclick="CP.mk.post(null)" title="Novo post (N)"><i class="ti ti-plus"></i><span>Novo post</span></button>
      ${nSemData ? `<div class="is mk-side-dica">${nSemData} ideia${nSemData > 1 ? 's' : ''} sem data</div>` : ''}
      <div class="is mk-side-dica mk-so-largo">Atalhos: <b>N</b> novo post · <b>←</b> <b>→</b> mudar período · <b>Esc</b> fechar painel</div>
    </aside>
    <main class="mk-main" id="mk-corpo"></main>
    <aside class="mk-painel" id="mk-painel"></aside>
  </div>`;
  if (MK.acaoId) paginaAcao();
  else ({ semana: telaSemana, acoes: telaAcoes, calendario, producao, ideias, referencias: mural, resultados, tarefas: todasTarefas, fornecedores, mercado: telaMercado })[MK.aba]();
  if (MK.postAberto && largo()) painelPost();
}
mk.aba = a => { MK.aba = a; MK.acaoId = null; lsSet('cp-mk-aba', a); desenhar(); $('scroll').scrollTop = 0; };
// redesenha só o conteúdo central (mantém o painel)
function redesenharCorpo() {
  if (!$('mk-corpo')) return;
  if (MK.acaoId) paginaAcao();
  else ({ semana: telaSemana, acoes: telaAcoes, calendario, producao, ideias, referencias: mural, resultados, tarefas: todasTarefas, fornecedores, mercado: telaMercado })[MK.aba]();
}

/* ============ filtros (ação, canal, situação) ============ */
const filtrar = ps => ps.filter(p => postOk(p)
  && (!MK.fAcoes.length || MK.fAcoes.includes(p.acao_id || '-'))
  && (!MK.fCanal || p.canal === MK.fCanal)
  && (!MK.fStatus || p.status === MK.fStatus)
  && (!MK.fMeus || p.responsavel === S.membro?.nome)
  && (!MK.fPilar || (MK.fPilar === '-' ? !p.pilar_id : p.pilar_id === MK.fPilar)));

function barraFiltros(opcoes = {}) {
  const usadas = acoesMkt().filter(a => D.posts.some(p => p.acao_id === a.id));
  const algum = MK.fAcoes.length || MK.fCanal || MK.fStatus || MK.fPilar || MK.fMeus;
  return `<div class="mk-filtros">
    <div class="mk-filtro-acoes">${usadas.map(a => `<button class="mk-fa ${MK.fAcoes.includes(a.id) ? 'on' : ''} ${MK.fAcoes.length && !MK.fAcoes.includes(a.id) ? 'apagada' : ''}" style="--cor:${a.cor || '#8a6d3b'}" onclick="CP.mk.fAcao('${a.id}')" title="${esc(a.nome)}"><span class="pt"></span>${esc(a.nome)}</button>`).join('')}
      ${D.posts.some(p => !p.acao_id) ? `<button class="mk-fa ${MK.fAcoes.includes('-') ? 'on' : ''} ${MK.fAcoes.length && !MK.fAcoes.includes('-') ? 'apagada' : ''}" style="--cor:#8a6d3b" onclick="CP.mk.fAcao('-')"><span class="pt"></span>Sem ação</button>` : ''}</div>
    <div class="mk-filtro-sel">
      <select onchange="CP.mk.fCanal(this.value)"><option value="">Todos os canais</option>${CANAIS_POST.map(([v, l]) => `<option value="${v}" ${MK.fCanal === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${opcoes.semStatus ? '' : `<select onchange="CP.mk.fStatus(this.value)"><option value="">Todas as situações</option>${STATUS_POST.map(([v, l]) => `<option value="${v}" ${MK.fStatus === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`}
      ${opcoes.semPilar || !D.pilares.length ? '' : `<select onchange="CP.mk.fPilar(this.value)"><option value="">Todos os pilares</option>${pilaresAtivos().map(x => `<option value="${x.id}" ${MK.fPilar === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}<option value="-" ${MK.fPilar === '-' ? 'selected' : ''}>Sem pilar</option></select>`}
      <label class="mk-check"><input type="checkbox" ${MK.fMeus ? 'checked' : ''} onchange="CP.mk.fMeus()"> Só os meus (sou responsável)</label>
      ${algum ? `<button class="btn-link" onclick="CP.mk.limparFiltros()">Limpar filtros</button>` : ''}
    </div>
  </div>`;
}
mk.fAcao = id => { MK.fAcoes = MK.fAcoes.includes(id) ? MK.fAcoes.filter(x => x !== id) : [...MK.fAcoes, id]; redesenharCorpo(); };
mk.fCanal = v => { MK.fCanal = v; redesenharCorpo(); };
mk.fStatus = v => { MK.fStatus = v; redesenharCorpo(); };
mk.fPilar = v => { MK.fPilar = v; redesenharCorpo(); };
mk.fMeus = () => { MK.fMeus = !MK.fMeus; redesenharCorpo(); };
mk.limparFiltros = () => { MK.fAcoes = []; MK.fCanal = ''; MK.fStatus = ''; MK.fPilar = ''; MK.fMeus = false; redesenharCorpo(); };

/* ============ cartão do post (calendário, semana, produção) ============ */
function cartao(p, tam = 'p') {
  const cor = corAcao(p.acao_id);
  const alerta = atrasado(p) ? 'atras' : pertoSemPronto(p) ? 'perto' : '';
  const sel = MK.postAberto === p.id ? ' sel' : '';
  const cp = tam !== 'p' ? capa(p.id) : null;
  const rf = tam !== 'p' && !cp && p.ref_thumb ? { thumb: p.ref_thumb } : null;
  return `<div class="pc pc-${tam} st-${p.status} ${alerta}${sel}${cp || rf ? ' com-img' : ''}" style="--cor:${cor}" draggable="true"
      ondragstart="CP.mk.arrastar(event,'${p.id}')" ondragend="CP.mk.fimArrastar()" onclick="event.stopPropagation();CP.mk.post('${p.id}')"
      title="${esc(p.titulo)} · ${esc(nomeAcao(p))} · ${label(STATUS_POST, p.status)}">
    ${cp ? img(cp.thumb, 'pc-img', 'draggable="false"') : rf ? `<div class="pc-ref">${img(rf.thumb, 'pc-img', 'draggable="false"')}<span>referência</span></div>` : ''}
    <div class="pc-top">${p.alterado_por ? `<span class="pc-av" title="Criado por ${esc(p.criado_por || '—')} · alterado por ${esc(p.alterado_por)} ${p.alterado_em ? quando(p.alterado_em) : ''}">${esc(iniciais(p.alterado_por))}</span>` : ''}<span class="pc-canal"><i class="ti ti-${ICONE_CANAL[p.canal] || 'dots'}"></i>${esc(label(CANAIS_POST, p.canal) || 'Sem canal')}</span>${p.hora ? `<span>${esc(p.hora)}</span>` : ''}${tam === 'p' && D.imgs.some(x => x.post_id === p.id) ? '<i class="ti ti-photo" style="color:var(--text3)"></i>' : ''}<span class="pc-st">${label(STATUS_POST, p.status)}</span></div>
    <div class="pc-tit">${esc(p.titulo)}</div>
    ${tam !== 'p' && acao(p.acao_id) ? `<div class="pc-acao">${esc(acao(p.acao_id).nome)}</div>` : ''}
    ${tam !== 'p' && pilar(p.pilar_id) ? `<div class="pc-pilar" style="--pc:${pilar(p.pilar_id).cor}">${esc(pilar(p.pilar_id).nome)}</div>` : ''}
    ${tam === 'g' && p.roteiro ? `<div class="pc-rot">${esc(p.roteiro.slice(0, 160))}${p.roteiro.length > 160 ? '…' : ''}</div>` : ''}
    ${tam === 'k' && p.data ? `<div class="pc-data ${alerta}">${alerta === 'atras' ? 'atrasado · ' : ''}${diaSemana(p.data)} ${dataBR(p.data)}</div>` : tam === 'k' ? '<div class="pc-data">sem data</div>' : ''}
  </div>`;
}

/* ============ arrastar e soltar ============ */
let arrastando = null;
mk.arrastar = (e, id) => {
  arrastando = id;
  e.dataTransfer.effectAllowed = 'copyMove';
  e.dataTransfer.setData('text/plain', id);
  document.body.classList.add('arrastando');
};
mk.fimArrastar = () => { arrastando = null; document.body.classList.remove('arrastando'); document.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo')); };
mk.sobre = e => {
  if (!arrastando) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = e.ctrlKey || e.altKey || e.metaKey ? 'copy' : 'move';
  e.currentTarget.classList.add('alvo');
};
mk.sai = e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('alvo'); };
// soltar num dia (data = 'AAAA-MM-DD'), na coluna sem data ('') ou numa coluna de situação (status)
mk.soltar = async (e, campo, valor) => {
  e.preventDefault();
  const id = arrastando || e.dataTransfer.getData('text/plain');
  mk.fimArrastar();
  const p = D.posts.find(x => x.id === id);
  if (!p) return;
  const novo = valor || null;
  const copia = e.ctrlKey || e.altKey || e.metaKey;
  if (!copia && (p[campo] || null) === novo) return;
  if (copia) {
    const { id: _, created_at, ...dados } = p;
    const o = { ...dados, [campo]: novo, status: campo === 'status' ? novo : 'ideia', publicado_link: null };
    delete o.pc_tmp;
    const n = await q(sb.from('posts').insert(o).select().single());
    D.posts.push(n);
    toast(`Post duplicado${campo === 'data' ? (novo ? ' para ' + dataBR(novo) : ' em sem data') : ''}`);
  } else {
    const antes = p[campo];
    p[campo] = novo;
    ordenar(); redesenharCorpo();
    const { error } = await sb.from('posts').update({ [campo]: novo }).eq('id', id);
    if (!error) { p.alterado_por = S.membro?.nome; p.alterado_em = new Date().toISOString(); }
    if (error) { p[campo] = antes; toast('Não foi possível mover o post', true); }
    else {
      ultimoMov = { id, campo, antes };
      toast(campo === 'data' ? (novo ? `Reagendado para ${diaSemana(novo)} ${dataBR(novo)} · Ctrl+Z desfaz` : 'Movido para sem data · Ctrl+Z desfaz')
        : campo === 'pilar_id' ? `Pilar: ${pilar(novo)?.nome || 'sem pilar'} · Ctrl+Z desfaz` : `Agora em ${label(STATUS_POST, novo)} · Ctrl+Z desfaz`);
    }
  }
  ordenar(); redesenharCorpo();
  if (MK.postAberto === id && largo()) painelPost();
};
let ultimoMov = null;
async function desfazer() {
  if (!ultimoMov) return;
  const { id, campo, antes } = ultimoMov; ultimoMov = null;
  const p = D.posts.find(x => x.id === id);
  if (!p) return;
  await q(sb.from('posts').update({ [campo]: antes ?? null }).eq('id', id));
  p[campo] = antes ?? null;
  ordenar(); redesenharCorpo();
  toast('Movimento desfeito');
}
const ordenar = () => D.posts.sort((a, b) => ((a.data || '9') + (a.hora || '')) < ((b.data || '9') + (b.hora || '')) ? -1 : 1);
const alvo = (campo, valor) => `ondragover="CP.mk.sobre(event)" ondragleave="CP.mk.sai(event)" ondrop="CP.mk.soltar(event,'${campo}','${valor}')"`;

/* ============ calendário ============ */
let calAberto = false;
function calendario() {
  const comData = filtrar(D.posts).filter(p => p.data).map(p => p.data).sort();
  if (!calAberto) {
    calAberto = true;
    if (!comData.some(d => d.startsWith(MK.mes))) { const prox = comData.find(d => d >= MK.mes + '-01'); if (prox) MK.mes = prox.slice(0, 7); }
  }
  if (!largo() && MK.vista === 'canal') MK.vista = 'mes';
  if (!MK.semana || !MK.semana.startsWith(MK.mes.slice(0, 4))) MK.semana = inicioSemana(MK.mes + '-01');
  const sem = MK.vista === 'semana';
  const titulo = sem ? tituloSemana(MK.semana) : mesNome(MK.mes);
  const VISTAS = [['mes', 'calendar-month', 'Mês'], ['semana', 'calendar-week', 'Semana'], ['canal', 'layout-rows', 'Por canal'], ['lista', 'list', 'Lista']];
  $('mk-corpo').innerHTML = `
    <div class="mk-topo">
      <div class="mk-nav-per">
        <button class="iconbtn" onclick="CP.mk.per(-1)" title="Anterior (←)"><i class="ti ti-chevron-left"></i></button>
        <b class="mk-per-tit ${sem ? '' : 'cap'}">${titulo}</b>
        <button class="iconbtn" onclick="CP.mk.per(1)" title="Próximo (→)"><i class="ti ti-chevron-right"></i></button>
        <button class="btn-link" onclick="CP.mk.hoje()">Hoje</button>
      </div>
      <label class="mk-check"><input type="checkbox" ${MK.calTarefas ? 'checked' : ''} onchange="CP.mk.tgCalTarefas()"> Mostrar tarefas</label>
      <div class="seg">${VISTAS.filter(v => largo() || v[0] !== 'canal').map(([k, i, l]) => `<button class="${MK.vista === k ? 'on' : ''}" onclick="CP.mk.vista('${k}')"><i class="ti ti-${i}"></i> ${l}</button>`).join('')}</div>
    </div>
    ${barraFiltros()}
    <div class="mk-cal-area">
      <div class="mk-cal-principal">${{ mes: vistaMes, semana: vistaSemana, canal: vistaCanal, lista: vistaLista }[MK.vista]()}</div>
      ${MK.vista !== 'lista' ? colunaSemData() : ''}
    </div>`;
}
function tituloSemana(ini) {
  const fim = somaDias(ini, 6);
  return `${dataBR(ini).slice(0, 5)} a ${dataBR(fim)}`;
}
mk.per = n => {
  if (MK.vista === 'semana') { MK.semana = somaDias(MK.semana, 7 * n); MK.mes = somaDias(MK.semana, 3).slice(0, 7); }
  else { MK.mes = somaMes(MK.mes, n); MK.semana = inicioSemana(MK.mes + '-01'); }
  calendario();
};
mk.hoje = () => { MK.mes = hoje().slice(0, 7); MK.semana = inicioSemana(hoje()); calendario(); };
mk.irMes = m => { MK.mes = m; MK.semana = inicioSemana(m + '-01'); calendario(); };
mk.vista = v => {
  if (v === 'semana' && MK.vista !== 'semana') {
    const hj = hoje();
    MK.semana = hj.startsWith(MK.mes) ? inicioSemana(hj) : inicioSemana(MK.mes + '-01');
  }
  MK.vista = v; lsSet('cp-cal-vista', v); calendario();
};

// ações que acontecem no período, para mostrar como faixa colorida
function acoesNoPeriodo(ini, fim) {
  return acoesMkt().filter(a => a.inicio && a.inicio <= fim && (a.fim || a.inicio) >= ini && (!MK.fAcoes.length || MK.fAcoes.includes(a.id)));
}

function vistaMes() {
  const ini = MK.mes + '-01', fim = fimMes(MK.mes);
  const ps = filtrar(D.posts).filter(p => p.data && p.data >= ini && p.data <= fim);
  const y = Number(MK.mes.slice(0, 4)), m = Number(MK.mes.slice(5, 7));
  const primeiro = new Date(y, m - 1, 1).getDay(), dias = new Date(y, m, 0).getDate(), hj = hoje();
  const comPost = new Set(ps.map(p => p.data));
  const semPost = dias - comPost.size;
  const pub = ps.filter(p => p.status === 'publicado').length;
  const atras = ps.filter(atrasado).length;
  const acs = acoesNoPeriodo(ini, fim);
  // linhas da grade: semanas
  const cel = [];
  for (let i = 0; i < primeiro; i++) cel.push(null);
  for (let d = 1; d <= dias; d++) cel.push(`${MK.mes}-${String(d).padStart(2, '0')}`);
  while (cel.length % 7) cel.push(null);
  const semanas = [];
  for (let i = 0; i < cel.length; i += 7) semanas.push(cel.slice(i, i + 7));
  const max = largo() ? 6 : 2;
  const proximo = !ps.length ? filtrar(D.posts).filter(p => p.data && p.data > fim).map(p => p.data).sort()[0] : null;
  return `
    <div class="mk-resumo">
      <span><b>${ps.length}</b> post${ps.length === 1 ? '' : 's'}</span>
      <span><b>${pub}</b> publicado${pub === 1 ? '' : 's'}</span>
      <span><b>${semPost}</b> dia${semPost === 1 ? '' : 's'} sem post</span>
      ${atras ? `<span class="alerta"><b>${atras}</b> atrasado${atras === 1 ? '' : 's'}</span>` : ''}
      ${proximo ? `<button class="btn-link" onclick="CP.mk.irMes('${proximo.slice(0, 7)}')">Próximo post em ${mesNome(proximo.slice(0, 7))} →</button>` : ''}
    </div>
    ${equilibrioPilares(ps)}
    ${acs.length ? `<div class="mk-faixas">${acs.map(a => {
      const a0 = a.inicio < ini ? ini : a.inicio, a1 = (a.fim || a.inicio) > fim ? fim : (a.fim || a.inicio);
      const esq = (Number(a0.slice(8)) - 1) / dias * 100, larg = (Number(a1.slice(8)) - Number(a0.slice(8)) + 1) / dias * 100;
      return `<div class="mk-faixa-linha"><div class="mk-faixa" style="--cor:${a.cor};left:${esq}%;width:${larg}%" onclick="CP.mk.abrir('${a.id}')" title="${esc(a.nome)} · ${periodo(a)}">${esc(a.nome)}</div></div>`;
    }).join('')}</div>` : ''}
    <div class="mk-mes">
      <div class="mk-mes-cab">${DIAS.map(d => `<div>${d}</div>`).join('')}${largo() ? '<div class="mk-sem-n">sem.</div>' : ''}</div>
      ${semanas.map(sem => {
        const nSem = sem.filter(Boolean).reduce((s, d) => s + ps.filter(p => p.data === d).length, 0);
        return `<div class="mk-mes-linha">${sem.map((d, i) => {
          if (!d) return '<div class="mk-dia fora"></div>';
          const doDia = ps.filter(p => p.data === d);
          const fds = i === 0 || i === 6;
          return `<div class="mk-dia${d === hj ? ' hoje' : ''}${d < hj ? ' passado' : ''}${fds ? ' fds' : ''}${doDia.length >= 3 ? ' cheio' : ''}" ${alvo('data', d)} ondblclick="CP.mk.post(null,null,'${d}')">
            <div class="mk-dia-num"><span>${Number(d.slice(8))}</span>${doDia.length >= 3 ? `<em title="Muitos posts no mesmo dia">${doDia.length}</em>` : ''}<button class="mk-dia-add" onclick="event.stopPropagation();CP.mk.post(null,null,'${d}')" title="Novo post neste dia"><i class="ti ti-plus"></i></button></div>
            ${doDia.slice(0, max).map(p => cartao(p, 'p')).join('')}
            ${doDia.length > max ? `<button class="mk-mais" onclick="CP.mk.verDia('${d}')">+${doDia.length - max} post${doDia.length - max > 1 ? 's' : ''}</button>` : ''}
            ${chipsTarefas(d)}
          </div>`;
        }).join('')}${largo() ? `<div class="mk-sem-n ${nSem < 3 ? 'pouco' : ''}" title="Posts nesta semana">${nSem}</div>` : ''}</div>`;
      }).join('')}
    </div>
    <div class="is mk-legenda">${STATUS_POST.map(([v, l]) => `<span class="mk-leg st-${v}"><i></i>${l}</span>`).join('')}
      <span class="mk-so-largo">· Arraste para mudar o dia · Ctrl + arrastar duplica · duplo clique no dia cria post</span></div>`;
}
// tarefas com prazo no dia, mostradas no calendário de posts (opcional)
function chipsTarefas(d) {
  if (!MK.calTarefas) return '';
  return D.tarefas.filter(t => t.prazo === d && tarefaOk(t)).map(t => `<div class="tk-chip ${t.status === 'feito' ? 'feito' : ''} ${prazoClasse(t)}" style="--cor:${acao(t.acao_id)?.cor || 'var(--border2)'}" onclick="event.stopPropagation();CP.mk.tarefa('${t.id}')" title="Tarefa: ${esc(t.titulo)}${t.responsavel ? ' · ' + esc(t.responsavel) : ''}"><i class="ti ti-${t.status === 'feito' ? 'circle-check' : 'checkbox'}"></i>${esc(t.titulo)}</div>`).join('');
}
mk.tgCalTarefas = () => { MK.calTarefas = !MK.calTarefas; lsSet('cp-cal-tarefas', MK.calTarefas ? '1' : ''); calendario(); };
mk.verDia = d => { MK.vista = 'semana'; MK.semana = inicioSemana(d); lsSet('cp-cal-vista', 'semana'); calendario(); };

function vistaSemana() {
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(MK.semana, i));
  const ps = filtrar(D.posts).filter(p => p.data && p.data >= dias[0] && p.data <= dias[6]);
  const hj = hoje();
  const acs = acoesNoPeriodo(dias[0], dias[6]);
  return `
    <div class="mk-resumo"><span><b>${ps.length}</b> post${ps.length === 1 ? '' : 's'} na semana</span>
      ${acs.map(a => `<span class="mk-acao-tag" style="--cor:${a.cor}" onclick="CP.mk.abrir('${a.id}')">${esc(a.nome)}</span>`).join('')}</div>
    <div class="mk-semana">${dias.map(d => {
      const doDia = ps.filter(p => p.data === d);
      return `<div class="mk-sdia${d === hj ? ' hoje' : ''}${d < hj ? ' passado' : ''}" ${alvo('data', d)} ondblclick="CP.mk.post(null,null,'${d}')">
        <div class="mk-sdia-cab"><span>${diaSemana(d)}</span><b>${Number(d.slice(8))}</b><button class="mk-dia-add" onclick="CP.mk.post(null,null,'${d}')" title="Novo post neste dia"><i class="ti ti-plus"></i></button></div>
        ${doDia.map(p => cartao(p, 'g')).join('') || '<div class="mk-vazio">sem post</div>'}
        ${chipsTarefas(d)}
      </div>`;
    }).join('')}</div>`;
}

// linhas = canais, colunas = dias do mês: mostra o equilíbrio entre canais
function vistaCanal() {
  const ini = MK.mes + '-01', fim = fimMes(MK.mes);
  const ps = filtrar(D.posts).filter(p => p.data && p.data >= ini && p.data <= fim);
  const nDias = Number(fim.slice(8)), hj = hoje();
  const dias = Array.from({ length: nDias }, (_, i) => `${MK.mes}-${String(i + 1).padStart(2, '0')}`);
  const canais = CANAIS_POST.filter(([v]) => !MK.fCanal || v === MK.fCanal);
  return `<div class="mk-canal" style="--n:${nDias}">
    <div class="mk-canal-linha cab"><div class="mk-canal-nome"></div>${dias.map(d => `<div class="mk-canal-d ${dt(d).getDay() % 6 === 0 ? 'fds' : ''} ${d === hj ? 'hoje' : ''}"><small>${diaSemana(d)[0]}</small>${Number(d.slice(8))}</div>`).join('')}<div class="mk-canal-tot">total</div></div>
    ${canais.map(([v, l]) => {
      const pc = ps.filter(p => p.canal === v);
      return `<div class="mk-canal-linha"><div class="mk-canal-nome"><i class="ti ti-${ICONE_CANAL[v]}"></i> ${l}</div>
        ${dias.map(d => `<div class="mk-canal-cel ${dt(d).getDay() % 6 === 0 ? 'fds' : ''}" ${alvo('data', d)}>${pc.filter(p => p.data === d).map(p => `<div class="pc-ponto st-${p.status}" style="--cor:${corAcao(p.acao_id)}" draggable="true" ondragstart="CP.mk.arrastar(event,'${p.id}')" ondragend="CP.mk.fimArrastar()" onclick="CP.mk.post('${p.id}')" title="${esc(p.titulo)} · ${esc(nomeAcao(p))} · ${label(STATUS_POST, p.status)}"></div>`).join('')}</div>`).join('')}
        <div class="mk-canal-tot"><b>${pc.length}</b></div></div>`;
    }).join('')}
  </div>
  <div class="is mk-legenda">Cada quadradinho é um post, na cor da ação. Passe o mouse para ver o título; arraste para outro dia. Quadradinho vazado = ainda não está pronto.</div>`;
}

function vistaLista() {
  const ini = MK.mes + '-01', fim = fimMes(MK.mes);
  const ps = filtrar(D.posts).filter(p => p.data && p.data >= ini && p.data <= fim);
  if (!ps.length) return '<div class="card mk-card"><div class="empty">Nenhum post neste mês.</div></div>';
  const g = {};
  ps.forEach(p => (g[p.data] = g[p.data] || []).push(p));
  return `<div class="card mk-card">${Object.entries(g).map(([d, l]) => `<div class="is mk-lista-dia">${diaSemana(d)} · ${dataBR(d)}</div>${l.map(linhaPost).join('')}`).join('')}</div>`;
}
function linhaPost(p) {
  return `<div class="item click" onclick="CP.mk.post('${p.id}')">
    <div class="mk-ico" style="--cor:${corAcao(p.acao_id)}"><i class="ti ti-${ICONE_CANAL[p.canal] || 'dots'}"></i></div>
    <div class="im"><div class="in" style="white-space:normal">${esc(p.titulo)}</div>
      <div class="is">${label(CANAIS_POST, p.canal)}${p.hora ? ' · ' + esc(p.hora) : ''} · ${esc(nomeAcao(p))}${atrasado(p) ? ' · <b style="color:var(--c5)">atrasado</b>' : ''}</div></div>
    <span class="badge ${COR_POST[p.status]}">${label(STATUS_POST, p.status)}</span></div>`;
}

function colunaSemData() {
  const ps = filtrar(D.posts).filter(p => !p.data);
  return `<div class="mk-semdata" ${alvo('data', '')}>
    <div class="mk-semdata-cab"><b>Sem data</b><span>${ps.length}</span></div>
    <div class="is" style="margin:0 0 8px">Ideias guardadas. Arraste para um dia quando decidir; arraste para cá para tirar a data.</div>
    <input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mk.ideiaRapida(this)">
    ${ps.map(p => cartao(p, 'm')).join('') || '<div class="mk-vazio">Nenhuma ideia sem data.</div>'}
  </div>`;
}
// cria uma ideia sem data só com o título (ação: a do filtro, ou a primeira em andamento)
mk.ideiaRapida = async el => {
  const titulo = el.value.trim();
  if (!titulo) return;
  const acaoId = acaoInicial() || null;
  el.disabled = true;
  const n = await q(sb.from('posts').insert({ titulo, acao_id: acaoId, canal: MK.fCanal || 'feed', status: 'ideia', data: null }).select().single());
  D.posts.push(n);
  redesenharCorpo();
  toast(acaoId ? `Ideia guardada em ${acao(acaoId)?.nome}` : 'Ideia guardada');
  setTimeout(() => document.querySelector('.mk-ideia')?.focus(), 30);
};

/* ============ pilares de conteúdo ============ */
// barra empilhada: quanto de cada pilar há nos posts, comparado com a meta
function equilibrioPilares(ps, titulo = 'Pilares no mês') {
  if (!D.pilares.length || !ps.length) return '';
  const tot = ps.length;
  const partes = [...pilaresAtivos().map(x => ({ x, n: ps.filter(p => p.pilar_id === x.id).length })), { x: { nome: 'Sem pilar', cor: 'var(--border2)', id: '-' }, n: ps.filter(p => !pilar(p.pilar_id)).length }].filter(o => o.n);
  return `<div class="mk-pilares">
    <div class="mk-pilares-tit">${titulo} <button class="btn-link" onclick="CP.mk.gerenciarPilares()">editar pilares</button></div>
    <div class="mk-pilares-barra">${partes.map(o => `<div style="flex:${o.n};background:${o.x.cor}" title="${esc(o.x.nome)}: ${o.n} (${Math.round(o.n / tot * 100)}%)" onclick="CP.mk.fPilar('${o.x.id}')"></div>`).join('')}</div>
    <div class="mk-pilares-leg">${partes.map(o => {
      const pct = Math.round(o.n / tot * 100);
      return `<span><i style="background:${o.x.cor}"></i>${esc(o.x.nome)} <b>${pct}%</b></span>`;
    }).join('')}</div>
  </div>`;
}

/* ============ banco de ideias (quadro por pilar) ============ */
function ideias() {
  const ps = filtrar(D.posts).filter(p => !p.data || p.status === 'ideia');
  const prox30 = filtrar(D.posts).filter(p => p.data && p.data >= hoje() && p.data <= somaDias(hoje(), 30));
  const colunas = [...pilaresAtivos().sort((a, b) => a.ordem - b.ordem).map(x => ({ id: x.id, nome: x.nome, cor: x.cor, desc: x.descricao })), { id: '', nome: 'Sem pilar', cor: 'var(--text3)', desc: 'Arraste para um pilar' }];
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Banco de ideias</div>
      <div style="display:flex;gap:8px"><button class="btn-sec mk-btn-auto" onclick="CP.mk.modelos()"><i class="ti ti-template"></i> Modelos de post</button>
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.gerenciarPilares()"><i class="ti ti-adjustments"></i> Pilares de conteúdo</button></div></div>
    <div class="mk-cap">
      <input class="inp" id="mk-cap-txt" placeholder="Escreva a ideia e aperte Enter" onkeydown="if(event.key==='Enter')CP.mk.capturar()">
      <select id="mk-cap-acao">${optSemAcao(acaoInicial())}${acoesMkt().map(a => `<option value="${a.id}" ${acaoInicial() === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select>
      <select id="mk-cap-pilar"><option value="">Sem pilar</option>${pilaresAtivos().map(x => `<option value="${x.id}" ${MK.fPilar === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
      <select id="mk-cap-canal">${CANAIS_POST.map(([v, l]) => `<option value="${v}" ${(MK.fCanal || 'feed') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    ${barraFiltros({ semPilar: true })}
    <div class="mk-sec">${equilibrioPilares(prox30, 'Pilares nos próximos 30 dias')}</div>
    <div class="is mk-sec" style="margin-bottom:8px">Escreva a ideia no campo de cima (ou no "+ Nova ideia" da coluna do pilar) e aperte Enter. Aparecem aqui os posts sem data ou ainda em "ideia". Arraste entre colunas para mudar o pilar; clique no nome ou na descrição de um pilar para editar.</div>
    <div class="mk-kanban mk-ideias" style="--cols:${colunas.length}">${colunas.map(c => {
      const l = ps.filter(p => c.id ? p.pilar_id === c.id : !pilar(p.pilar_id));
      if (!c.id) return `<div class="mk-col" style="--st:${c.cor}" ${alvo('pilar_id', '')}>
        <div class="mk-col-cab"><i></i><b>${esc(c.nome)}</b><span>${l.length}</span></div>
        <div class="is" style="margin:-2px 0 4px">${esc(c.desc)}</div>
        <input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mk.ideiaPilar(this,'')">
        ${l.map(p => cartao(p, 'k')).join('') || '<div class="mk-vazio">Nenhuma ideia</div>'}
      </div>`;
      const i = colunas.indexOf(c), n = colunas.length - 1;
      const ed = (campo, txt, cls, ph) => `<div class="${cls}" contenteditable="true" spellcheck="false" data-ph="${ph}" data-orig="${esc(txt || '')}"
          onkeydown="CP.mk.plTecla(event)" onblur="CP.mk.plCampo('${c.id}','${campo}',this)">${esc(txt || '')}</div>`;
      return `<div class="mk-col" style="--st:${c.cor}" ${alvo('pilar_id', c.id)}>
        <div class="mk-col-cab mk-pl-cab"><i class="mk-pl-cor" onclick="CP.mk.pilar('${c.id}',true)" title="Mudar cor, meta ou excluir"></i>
          ${ed('nome', c.nome, 'mk-pl-nome', 'Nome do pilar')}<span>${l.length}</span>
          <div class="mk-pl-acoes">
            ${i > 0 ? `<button onclick="CP.mk.moverPilar('${c.id}',-1)" title="Mover para a esquerda"><i class="ti ti-chevron-left"></i></button>` : ''}
            ${i < n - 1 ? `<button onclick="CP.mk.moverPilar('${c.id}',1)" title="Mover para a direita"><i class="ti ti-chevron-right"></i></button>` : ''}
            <button onclick="CP.mk.pilar('${c.id}',true)" title="Cor, meta e excluir"><i class="ti ti-dots"></i></button>
          </div></div>
        ${ed('descricao', c.desc, 'is mk-pl-desc', 'Do que fala este pilar…')}
        <input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mk.ideiaPilar(this,'${c.id}')">
        ${l.map(p => cartao(p, 'k')).join('') || '<div class="mk-vazio">Nenhuma ideia</div>'}
      </div>`;
    }).join('')}<button class="mk-col mk-col-novo" onclick="CP.mk.pilar(null,true)"><i class="ti ti-plus"></i> Novo pilar</button></div>`;
}
// ideia criada dentro da coluna: já entra com aquele pilar (ação e canal vêm dos campos do topo)
mk.ideiaPilar = async (el, pilarId) => {
  const titulo = el.value.trim();
  if (!titulo) return;
  const o = { titulo, acao_id: $('mk-cap-acao')?.value || null, pilar_id: pilarId || null, canal: $('mk-cap-canal')?.value || 'feed', status: 'ideia', data: null };
  const sel = { a: o.acao_id || '', p: $('mk-cap-pilar')?.value || '', c: o.canal };
  el.disabled = true;
  D.posts.push(await q(sb.from('posts').insert(o).select().single()));
  ideias();
  $('mk-cap-acao').value = sel.a; $('mk-cap-pilar').value = sel.p; $('mk-cap-canal').value = sel.c;
  [...document.querySelectorAll('.mk-ideias .mk-col')].find(c => c.getAttribute('ondrop')?.includes(`'${pilarId}'`))?.querySelector('.mk-ideia')?.focus();
  toast('Ideia guardada');
};
mk.capturar = async () => {
  const t = $('mk-cap-txt').value.trim();
  if (!t) return;
  const o = { titulo: t, acao_id: $('mk-cap-acao').value || null, pilar_id: $('mk-cap-pilar').value || null, canal: $('mk-cap-canal').value, status: 'ideia', data: null };
  const sel = { a: o.acao_id || '', p: o.pilar_id || '', c: o.canal };
  D.posts.push(await q(sb.from('posts').insert(o).select().single()));
  ideias();
  $('mk-cap-acao').value = sel.a; $('mk-cap-pilar').value = sel.p; $('mk-cap-canal').value = sel.c;
  $('mk-cap-txt').focus();
  toast('Ideia guardada');
};

// edição direto no cabeçalho da coluna
mk.plTecla = e => {
  const el = e.currentTarget;
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el.blur(); }
  if (e.key === 'Escape') { e.preventDefault(); el.textContent = el.dataset.orig; el.blur(); }
};
mk.plCampo = async (id, campo, el) => {
  const v = el.textContent.replace(/\s+/g, ' ').trim();
  const x = pilar(id);
  if (!x || v === (x[campo] || '')) { el.textContent = x?.[campo] || ''; return; }
  if (campo === 'nome' && !v) { el.textContent = x.nome; return toast('O pilar precisa de um nome', true); }
  const antes = x[campo];
  x[campo] = v || null;
  el.textContent = v; el.dataset.orig = v;
  const { error } = await sb.from('pilares').update({ [campo]: v || null }).eq('id', id);
  if (error) { x[campo] = antes; el.textContent = antes || ''; return toast('Não foi possível salvar', true); }
  toast('Pilar atualizado');
};
mk.moverPilar = async (id, d) => {
  const l = pilaresAtivos().sort((a, b) => a.ordem - b.ordem);
  const i = l.findIndex(x => x.id === id), j = i + d;
  if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  l.forEach((x, k) => { x.ordem = k + 1; });
  D.pilares.sort((a, b) => a.ordem - b.ordem);
  ideias();
  await Promise.all(l.map(x => sb.from('pilares').update({ ordem: x.ordem }).eq('id', x.id)));
};

mk.gerenciarPilares = () => {
  abrirModal(`<h3>Pilares de conteúdo<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="info">Os grandes temas que a Casa Penna fala. Cada post recebe um pilar, e o calendário mostra se o mês está equilibrado. </div>
    <div id="pl-lista">${D.pilares.map(x => `<div class="item click" onclick="CP.mk.pilar('${x.id}')"><span class="mk-pt" style="--cor:${x.cor};width:14px;height:14px"></span>
      <div class="im"><div class="in">${esc(x.nome)}${x.ativo ? '' : ' <span class="badge bgr">inativo</span>'}</div><div class="is">${esc(x.descricao || '')}</div></div>
</div>`).join('') || '<div class="empty">Nenhum pilar.</div>'}</div>
    <div class="mact"><button class="btn-sec" onclick="CP.mk.pilar()"><i class="ti ti-plus"></i> Novo pilar</button></div>`);
};
let plDaColuna = false;
const depoisPilar = () => { if (plDaColuna) fecharModal(); else mk.gerenciarPilares(); redesenharCorpo(); };
mk.pilar = (id, daColuna = false) => {
  plDaColuna = daColuna;
  const x = id ? pilar(id) : { cor: PALETA[D.pilares.length % PALETA.length], ativo: true };
  abrirModal(`<h3>${id ? 'Editar pilar' : 'Novo pilar'}<button class="iconbtn x" onclick="${daColuna ? 'CP.fecharModal()' : 'CP.mk.gerenciarPilares()'}"><i class="ti ti-${daColuna ? 'x' : 'arrow-left'}"></i></button></h3>
    <div class="field"><label>Nome</label><input id="pl-nome" value="${esc(x.nome)}"></div>
    <div class="field"><label>Cor</label><div class="mk-cores" id="ea-cor">${PALETA.map(c => `<button class="${x.cor === c ? 'on' : ''}" style="background:${c}" data-v="${c}" onclick="CP.mk.escolherCor(this)"></button>`).join('')}</div></div>
    <div class="field"><label>Do que fala</label><input id="pl-desc" value="${esc(x.descricao)}"></div>
    <div class="toggle" onclick="CP.mk.tg('pl-ativo')"><span>Ativo</span><span id="pl-ativo" data-on="${x.ativo ? 1 : 0}">${sw(x.ativo)}</span></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarPilar('${id || ''}')">Salvar</button>
    ${id ? `<button class="btn-danger" onclick="CP.mk.apagarPilar('${id}')">Excluir pilar</button>` : ''}</div>`);
};
mk.salvarPilar = async id => {
  const o = { nome: $('pl-nome').value.trim(), cor: document.querySelector('#ea-cor button.on')?.dataset.v || '#8a6d3b', descricao: $('pl-desc').value.trim() || null,
    ativo: $('pl-ativo').dataset.on === '1' };
  if (!o.nome) return toast('Informe o nome', true);
  if (id) { await q(sb.from('pilares').update(o).eq('id', id)); Object.assign(pilar(id), o); }
  else D.pilares.push(await q(sb.from('pilares').insert({ ...o, ordem: Math.max(0, ...D.pilares.map(x => x.ordem || 0)) + 1 }).select().single()));
  toast('Pilar salvo'); depoisPilar();
};
mk.apagarPilar = async id => {
  if (!confirm('Excluir este pilar? Os posts dele ficam sem pilar.')) return;
  await q(sb.from('pilares').delete().eq('id', id));
  D.pilares = D.pilares.filter(x => x.id !== id);
  D.posts.forEach(p => { if (p.pilar_id === id) p.pilar_id = null; });
  depoisPilar();
};

/* ============ semana: o que fazer agora ============ */
function telaSemana() {
  const hj = hoje(), am = somaDias(hj, 1), fim7 = somaDias(hj, 6);
  const ps = D.posts.filter(postOk);
  const deHoje = ps.filter(p => p.data === hj), deAmanha = ps.filter(p => p.data === am);
  const atras = ps.filter(atrasado).sort((a, b) => a.data < b.data ? -1 : 1);
  const semMet = ps.filter(p => p.status === 'publicado' && p.data && p.data <= somaDias(hj, -2) && p.m_alcance == null && ['feed', 'reels', 'carrossel', 'stories'].includes(p.canal));
  const tAbertas = D.tarefas.filter(t => t.status !== 'feito' && tarefaOk(t));
  const tAtras = tAbertas.filter(t => t.prazo && t.prazo < hj), tSemana = tAbertas.filter(t => t.prazo && t.prazo >= hj && t.prazo <= fim7);
  const andamento = acoesMkt().filter(a => a.status === 'em_andamento' || (a.inicio && a.inicio <= hj && (a.fim || a.inicio) >= hj && a.status !== 'cancelada'));
  const proximas = acoesMkt().filter(a => a.inicio && a.inicio > hj && a.status !== 'cancelada' && !andamento.includes(a)).sort((a, b) => a.inicio < b.inicio ? -1 : 1).slice(0, 3);
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(hj, i));
  const ate = d => { const n = Math.round((dt(d) - dt(hj)) / 864e5); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`; };
  const lista = (l, vazio) => l.length ? l.map(p => cartao(p, 'm')).join('') : `<div class="mk-vazio">${vazio}</div>`;
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Semana · ${diaSemana(hj)} ${dataBR(hj)}</div></div>
    <div class="mk-semana-top">
      <div class="card mk-card"><div class="card-title"><i class="ti ti-sun"></i> Hoje <span class="right">${deHoje.length}</span></div>${lista(deHoje, 'Nenhum post para hoje')}
        <div class="card-title" style="margin-top:14px"><i class="ti ti-sunrise"></i> Amanhã <span class="right">${deAmanha.length}</span></div>${lista(deAmanha, 'Nada para amanhã')}</div>
      <div class="card mk-card ${atras.length ? 'mk-alerta' : ''}"><div class="card-title"><i class="ti ti-alert-triangle"></i> Posts atrasados <span class="right">${atras.length}</span></div>${lista(atras.slice(0, 8), 'Nenhum post atrasado')}${atras.length > 8 ? `<button class="btn-link" onclick="CP.mk.aba('producao')">ver todos na Produção</button>` : ''}</div>
      <div class="card mk-card"><div class="card-title"><i class="ti ti-checkbox"></i> Tarefas</div>
        ${tAtras.length ? `<div class="is" style="color:var(--c5);font-weight:600">Atrasadas</div>${tAtras.map(t => linhaTarefa(t, true)).join('')}` : ''}
        <div class="is" style="margin-top:6px">Próximos 7 dias</div>${tSemana.map(t => linhaTarefa(t, true)).join('') || '<div class="mk-vazio">Nada com prazo nesta semana</div>'}</div>
    </div>
    <div class="mk-sec"><div class="mk-grupo-tit" style="padding-left:0">Próximos 7 dias <span>${ps.filter(p => p.data >= hj && p.data <= fim7).length} posts</span></div>
      <div class="mk-semana mk-semana-curta">${dias.map(d => {
        const doDia = filtrar(ps).filter(p => p.data === d);
        return `<div class="mk-sdia${d === hj ? ' hoje' : ''}" ${alvo('data', d)} ondblclick="CP.mk.post(null,null,'${d}')">
          <div class="mk-sdia-cab"><span>${diaSemana(d)}</span><b>${Number(d.slice(8))}</b><button class="mk-dia-add" onclick="CP.mk.post(null,null,'${d}')"><i class="ti ti-plus"></i></button></div>
          ${doDia.map(p => cartao(p, 'm')).join('') || '<div class="mk-vazio">—</div>'}</div>`;
      }).join('')}</div></div>
    <div class="mk-semana-top" style="margin-top:12px">
      <div class="card mk-card"><div class="card-title"><i class="ti ti-speakerphone"></i> Ações agora</div>
        ${andamento.map(a => `<div class="item click" onclick="CP.mk.abrir('${a.id}')"><span class="mk-pt" style="--cor:${a.cor}"></span><div class="im"><div class="in">${esc(a.nome)}</div><div class="is">${periodo(a)}${a.fim && a.fim >= hj ? ` · termina ${ate(a.fim)}` : ''}</div></div></div>`).join('') || '<div class="mk-vazio">Nenhuma ação em andamento</div>'}
        ${proximas.length ? `<div class="is" style="margin-top:8px">Próximas</div>${proximas.map(a => `<div class="item click" onclick="CP.mk.abrir('${a.id}')"><span class="mk-pt" style="--cor:${a.cor}"></span><div class="im"><div class="in">${esc(a.nome)}</div><div class="is">começa ${ate(a.inicio)} · ${dataBR(a.inicio)}</div></div></div>`).join('')}` : ''}</div>
      <div class="card mk-card"><div class="card-title"><i class="ti ti-chart-bar"></i> Falta anotar o resultado <span class="right">${semMet.length}</span></div>
        <div class="is" style="margin-bottom:6px">Posts publicados há 2 dias ou mais sem alcance anotado.</div>${lista(semMet.slice(0, 6), 'Tudo anotado')}</div>
      <div class="card mk-card"><div class="card-title"><i class="ti ti-bulb"></i> Ideia rápida</div>
        <input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mk.ideiaRapida(this)">
        <div class="is">${ps.filter(p => !p.data).length} ideias guardadas sem data · <button class="btn-link" style="padding:0;font-size:12px" onclick="CP.mk.aba('ideias')">abrir banco de ideias</button></div></div>
    </div>`;
}

/* ============ mural de referências ============ */
const refCat = id => D.refCats.find(c => c.id === id);
function mural() {
  const fa = MK.refAcao, fc = MK.refCat;
  const base = D.refs;
  const l = base.filter(r => (!fa || (fa === '-' ? !r.acao_id : r.acao_id === fa)) && (!fc || (fc === '-' ? !refCat(r.categoria_id) : r.categoria_id === fc)));
  const usadas = acoesMkt().filter(a => base.some(r => r.acao_id === a.id));
  const semCat = base.filter(r => !refCat(r.categoria_id)).length;
  const cats = [...D.refCats].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Mural de referências</div>
      <label class="btn-sec mk-btn-auto" style="cursor:pointer"><input type="file" accept="image/*" multiple hidden onchange="CP.mk.refArquivos(this.files)"><i class="ti ti-photo-plus"></i> Enviar imagens</label></div>
    <div class="mk-cap mk-cap3">
      <input class="inp" id="rf-link" placeholder="Cole um link (Instagram, Pinterest, site…) e aperte Enter" onkeydown="if(event.key==='Enter')CP.mk.refLink(this.value)">
      <select id="rf-cat" title="Categoria das próximas referências"><option value="">Sem categoria</option>${cats.map(c => `<option value="${c.id}" ${fc === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>
      <select id="rf-acao" title="Ação das próximas referências"><option value="">Referência geral</option>${acoesMkt().map(a => `<option value="${a.id}" ${fa === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select>
    </div>
    <div class="mk-filtros">
      <div class="mk-filtro-acoes mk-cats">
        <button class="mk-fa ${!fc ? 'on' : ''}" style="--cor:var(--text2)" onclick="CP.mk.refFiltroCat('')">Todas (${base.length})</button>
        ${cats.map(c => `<button class="mk-fa ${fc === c.id ? 'on' : ''}" style="--cor:${c.cor}" onclick="CP.mk.refFiltroCat('${c.id}')" ondblclick="CP.mk.refCatEditar('${c.id}')" title="Duplo clique para editar"><span class="pt"></span>${esc(c.nome)} (${base.filter(r => r.categoria_id === c.id).length})</button>`).join('')}
        ${semCat && cats.length ? `<button class="mk-fa ${fc === '-' ? 'on' : ''}" style="--cor:var(--text3)" onclick="CP.mk.refFiltroCat('-')"><span class="pt"></span>Sem categoria (${semCat})</button>` : ''}
        <button class="mk-fa mk-fa-nova" onclick="CP.mk.refCatEditar()"><i class="ti ti-plus"></i> Nova categoria</button>
        ${fc && fc !== '-' ? `<button class="btn-link" style="font-size:13px" onclick="CP.mk.refCatEditar('${fc}')">editar categoria</button>` : ''}
      </div>
      ${usadas.length ? `<div class="mk-filtro-sel"><select onchange="CP.mk.refFiltro(this.value)"><option value="">Todas as ações</option><option value="-" ${fa === '-' ? 'selected' : ''}>Só gerais (sem ação)</option>${usadas.map(a => `<option value="${a.id}" ${fa === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>` : ''}
    </div>
    <div class="mk-mural" ondragover="CP.mk.sobreArq(event)" ondragleave="if(!this.contains(event.relatedTarget))this.classList.remove('alvo')" ondrop="CP.mk.soltarRef(event)">
      ${l.map(r => { const c = refCat(r.categoria_id); return `<div class="mr-item" style="--cor:${c ? c.cor : r.acao_id ? corAcao(r.acao_id) : 'var(--border2)'}">
        <button class="mr-virar" onclick="CP.mk.refIdeia('${r.id}')" title="Transformar em ideia"><i class="ti ti-bulb"></i> Virar ideia</button>
        ${r.tipo === 'imagem' ? `<div class="mr-img" onclick="CP.mk.verRef('${r.id}')">${img(r.thumb)}</div>`
          : `<a class="mr-link" href="${esc(r.url)}" target="_blank" rel="noopener"><i class="ti ti-${/instagram/.test(r.url) ? 'brand-instagram' : /pinterest/.test(r.url) ? 'brand-pinterest' : /tiktok/.test(r.url) ? 'brand-tiktok' : 'link'}"></i><b>${esc(r.titulo || dominio(r.url))}</b><small>${esc(dominio(r.url))}</small></a>`}
        <div class="mr-rodape" onclick="CP.mk.verRef('${r.id}')">${r.nota ? `<div class="mr-nota">${esc(r.nota)}</div>` : ''}
          <div class="mr-tags">${c ? `<span class="mr-cat" style="--cor:${c.cor}">${esc(c.nome)}</span>` : ''}<span class="is">${r.acao_id ? esc(acao(r.acao_id)?.nome || '') : 'geral'}${r.criado_por ? ' · por ' + esc(r.criado_por) : ''}</span></div></div>
      </div>`; }).join('') || `<div class="empty" style="column-span:all">${base.length ? 'Nenhuma referência neste filtro.' : 'Nenhuma referência esperando virar ideia.'} Arraste imagens para cá, cole com Ctrl+V ou cole um link no campo acima.</div>`}
    </div>`;
}
mk.refFiltro = v => { MK.refAcao = v; mural(); };
mk.refFiltroCat = v => { MK.refCat = v; mural(); };
mk.soltarRef = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.currentTarget.classList.remove('alvo'); mk.refArquivos(e.dataTransfer.files); };
const refAcaoSel = () => ($('rf-acao')?.value ?? (MK.refAcao && MK.refAcao !== '-' ? MK.refAcao : '')) || null;
const refCatSel = () => ($('rf-cat')?.value ?? (MK.refCat && MK.refCat !== '-' ? MK.refCat : '')) || null;
// mantém as escolhas de categoria e ação depois de redesenhar o mural
function muralMantendo() {
  const c = $('rf-cat')?.value, a = $('rf-acao')?.value;
  mural();
  if (c != null && $('rf-cat')) $('rf-cat').value = c;
  if (a != null && $('rf-acao')) $('rf-acao').value = a;
}
mk.refArquivos = async files => {
  files = [...files].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  const acaoId = refAcaoSel(), catId = refCatSel();
  toast(`Enviando ${files.length} imagem(ns)…`);
  let ok = 0;
  for (const f of files) {
    try {
      const r = await enviarImagem(f, 'referencias');
      D.refs.unshift(await q(sb.from('referencias').insert({ tipo: 'imagem', acao_id: acaoId, categoria_id: catId, path: r.path, thumb: r.thumb }).select().single()));
      ok++;
    } catch (e) { toast(`Não foi possível enviar ${f.name}`, true); }
  }
  if (ok) toast(`${ok} referência${ok > 1 ? 's' : ''} adicionada${ok > 1 ? 's' : ''}`);
  muralMantendo();
};
mk.refLink = async url => {
  url = (url || '').trim();
  if (!/^https?:\/\//.test(url)) return toast('Cole um link começando com http', true);
  D.refs.unshift(await q(sb.from('referencias').insert({ tipo: 'link', acao_id: refAcaoSel(), categoria_id: refCatSel(), url }).select().single()));
  toast('Link guardado');
  muralMantendo();
  setTimeout(() => $('rf-link')?.focus(), 30);
};
mk.verRef = id => {
  const r = D.refs.find(x => x.id === id);
  abrirModal(`<h3>Referência<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    ${r.tipo === 'imagem' ? `<div class="mr-grande">${img(r.path)}</div>` : `<div class="field"><label>Link</label><input id="rf-url" value="${esc(r.url)}"><a class="btn-link" href="${esc(r.url)}" target="_blank" rel="noopener">Abrir link</a></div>
      <div class="field"><label>Título</label><input id="rf-tit" value="${esc(r.titulo)}" placeholder="Ex.: Reels da @fulana com transição"></div>`}
    <div class="field"><label>Anotação (o que chamou atenção)</label><textarea id="rf-nota">${esc(r.nota)}</textarea></div>
    <div class="r2">
      <div class="field"><label>Categoria</label><select id="rf-cat-ed"><option value="">Sem categoria</option>${D.refCats.map(c => `<option value="${c.id}" ${r.categoria_id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
      <div class="field"><label>Ação</label><select id="rf-acao-ed"><option value="">Referência geral</option>${acoesMkt().map(a => `<option value="${a.id}" ${r.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    </div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarRef('${id}')">Salvar</button>
      <button class="btn-sec" onclick="CP.mk.refIdeia('${id}')"><i class="ti ti-bulb"></i> Transformar em ideia</button>
      <button class="btn-danger" onclick="CP.mk.apagarRef('${id}')">Excluir</button></div>`);
};
mk.salvarRef = async id => {
  const r = D.refs.find(x => x.id === id);
  const o = { nota: $('rf-nota').value.trim() || null, acao_id: $('rf-acao-ed').value || null, categoria_id: $('rf-cat-ed').value || null };
  if (r.tipo === 'link') { o.url = $('rf-url').value.trim(); o.titulo = $('rf-tit').value.trim() || null; }
  await q(sb.from('referencias').update(o).eq('id', id));
  Object.assign(r, o);
  fecharModal(); toast('Referência salva');
  if (MK.aba === 'referencias' && !MK.acaoId) muralMantendo();
};
mk.apagarRef = async id => {
  if (!confirm('Excluir esta referência?')) return;
  const r = D.refs.find(x => x.id === id);
  await q(sb.from('referencias').delete().eq('id', id));
  if (r.tipo === 'imagem') await apagarArquivos([r.path, r.thumb]);
  D.refs = D.refs.filter(x => x.id !== id);
  fecharModal();
  if (MK.aba === 'referencias' && !MK.acaoId) muralMantendo();
};
// referência → ideia: cria um post sem data ligado à referência
mk.refIdeia = id => {
  const r = D.refs.find(x => x.id === id);
  const acaoPadrao = r.acao_id || acaoInicial();
  const titulo = r.titulo || (r.nota || '').split('\n')[0].slice(0, 80);
  abrirModal(`<h3>Transformar em ideia<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="ri-ref">${r.tipo === 'imagem' ? img(r.thumb) : `<i class="ti ti-link"></i>`}<div><div class="in" style="white-space:normal">${esc(r.titulo || (r.tipo === 'link' ? dominio(r.url) : 'Imagem de referência'))}</div>${r.nota ? `<div class="is">${esc(r.nota)}</div>` : ''}</div></div>
    <div class="field"><label>Ideia</label><input id="ri-tit" value="${esc(titulo)}" placeholder="Ex.: Reels com a mesma transição, mostrando o bordado" onkeydown="if(event.key==='Enter')CP.mk.refIdeiaOk('${id}')"></div>
    <div class="field"><label>Ação</label><select id="ri-acao">${optSemAcao(acaoPadrao)}${acoesMkt().map(a => `<option value="${a.id}" ${acaoPadrao === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="field"><label>Canal</label></div>
    <div class="chips" id="ri-canal">${CANAIS_POST.map(([v, l]) => `<button class="chip sm ${(r.tipo === 'link' && /reel|tiktok/.test(r.url) ? 'reels' : 'feed') === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ri-canal',this)">${l}</button>`).join('')}</div>
    ${D.pilares.length ? `<div class="field"><label>Pilar</label></div>
    <div class="chips" id="ri-pilar"><button class="chip sm on" data-v="" onclick="CP.mk.escolher('ri-pilar',this)">Sem pilar</button>${pilaresAtivos().map(x => `<button class="chip sm" data-v="${x.id}" onclick="CP.mk.escolher('ri-pilar',this)"><span class="mk-pt" style="--cor:${x.cor}"></span>${esc(x.nome)}</button>`).join('')}</div>` : ''}
    <div class="field"><label>O que fazer (opcional)</label><textarea id="ri-rot" placeholder="O que aproveitar desta referência: a pose, a luz, o texto, a transição…">${esc(r.nota)}</textarea></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.refIdeiaOk('${id}')">Criar ideia</button></div>`);
  setTimeout(() => { const el = $('ri-tit'); if (el) { el.focus(); el.select(); } }, 50);
};
mk.refIdeiaOk = async (id, abrir = false) => {
  const r = D.refs.find(x => x.id === id);
  const titulo = $('ri-tit').value.trim();
  if (!titulo) return toast('Escreva a ideia', true);
  const acaoId = $('ri-acao').value || null;
  const o = { titulo, acao_id: acaoId, canal: escolhido('ri-canal') || 'feed', pilar_id: escolhido('ri-pilar') || null, status: 'ideia', data: null,
    roteiro: $('ri-rot').value.trim() || null, referencias: r.tipo === 'link' ? r.url : null, ref_por: r.criado_por || null,
    ref_path: r.tipo === 'imagem' ? r.path : null, ref_thumb: r.tipo === 'imagem' ? r.thumb : null };
  const n = await q(sb.from('posts').insert(o).select().single());
  D.posts.push(n);
  // a referência segue na esteira: vira a ideia e sai do mural (a imagem passa a ser do post)
  await q(sb.from('referencias').delete().eq('id', id));
  D.refs = D.refs.filter(x => x.id !== id);
  fecharModal();
  toast('Virou ideia: está no Banco de ideias');
  redesenharTudo();
};

// categorias do mural (ex.: Poses, Cenários, Cores, Legendas)
mk.refCatEditar = id => {
  const c = id ? refCat(id) : { cor: PALETA[D.refCats.length % PALETA.length] };
  const n = id ? D.refs.filter(r => r.categoria_id === id).length : 0;
  abrirModal(`<h3>${id ? 'Editar categoria' : 'Nova categoria'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome</label><input id="rc-nome" value="${esc(c.nome)}" placeholder="Ex.: Poses, Cenários, Paleta de cores" onkeydown="if(event.key==='Enter')CP.mk.refCatSalvar('${id || ''}')"></div>
    <div class="field"><label>Cor</label><div class="mk-cores" id="ea-cor">${PALETA.map(x => `<button class="${c.cor === x ? 'on' : ''}" style="background:${x}" data-v="${x}" onclick="CP.mk.escolherCor(this)"></button>`).join('')}</div></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.refCatSalvar('${id || ''}')">Salvar</button>
    ${id ? `<button class="btn-danger" onclick="CP.mk.refCatApagar('${id}')">Excluir categoria${n ? ` (as ${n} referências ficam sem categoria)` : ''}</button>` : ''}</div>`);
  setTimeout(() => $('rc-nome')?.focus(), 50);
};
mk.refCatSalvar = async id => {
  const o = { nome: $('rc-nome').value.trim(), cor: document.querySelector('#ea-cor button.on')?.dataset.v || '#8a6d3b' };
  if (!o.nome) return toast('Informe o nome', true);
  if (id) { await q(sb.from('ref_categorias').update(o).eq('id', id)); Object.assign(refCat(id), o); }
  else { const n = await q(sb.from('ref_categorias').insert({ ...o, ordem: D.refCats.length + 1 }).select().single()); D.refCats.push(n); MK.refCat = n.id; }
  fecharModal(); toast('Categoria salva'); mural();
};
mk.refCatApagar = async id => {
  if (!confirm('Excluir esta categoria? As referências dela continuam no mural, sem categoria.')) return;
  await q(sb.from('ref_categorias').delete().eq('id', id));
  D.refCats = D.refCats.filter(c => c.id !== id);
  D.refs.forEach(r => { if (r.categoria_id === id) r.categoria_id = null; });
  if (MK.refCat === id) MK.refCat = '';
  fecharModal(); mural();
};

/* ============ resultados dos posts publicados ============ */
const eng = p => p.m_alcance ? ((p.m_curtidas || 0) + (p.m_comentarios || 0) + (p.m_salvamentos || 0) + (p.m_compartilhamentos || 0)) / p.m_alcance * 100 : null;
const media = (l, f) => { const v = l.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const nf = n => n == null ? '—' : Math.round(n).toLocaleString('pt-BR');
const pf = n => n == null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
function resultados() {
  const desde = MK.resPeriodo === 'tudo' ? '0000' : somaDias(hoje(), -Number(MK.resPeriodo));
  const pubs = filtrar(D.posts).filter(p => p.status === 'publicado' && p.data && p.data >= desde && p.data <= hoje());
  const com = pubs.filter(p => p.m_alcance != null);
  const agrupar = (chave, nome, cor) => {
    const g = {};
    com.forEach(p => { const k = chave(p) || '-'; (g[k] = g[k] || []).push(p); });
    const linhas = Object.entries(g).map(([k, l]) => ({ k, nome: nome(k), cor: cor(k), n: l.length, alc: media(l, p => p.m_alcance), eng: media(l, eng), salv: media(l, p => p.m_salvamentos), msg: l.reduce((s, p) => s + (p.m_mensagens || 0), 0), vendas: l.reduce((s, p) => s + (p.m_vendas || 0), 0) })).sort((a, b) => (b.eng || 0) - (a.eng || 0));
    const maxE = Math.max(1, ...linhas.map(x => x.eng || 0));
    return linhas.length ? `<div style="overflow-x:auto"><table class="mk-cmp mk-res-tab"><thead><tr><th></th><th>Posts</th><th>Alcance médio</th><th>Engajamento</th><th>Salvam. médio</th><th>Mensagens</th><th>Vendas</th></tr></thead><tbody>
      ${linhas.map(x => `<tr><td class="mk-cmp-nome"><span class="mk-pt" style="--cor:${x.cor}"></span>${esc(x.nome)}</td><td>${x.n}</td><td>${nf(x.alc)}</td>
        <td><div class="mk-cmp-cel"><span>${pf(x.eng)}</span><i style="width:${(x.eng || 0) / maxE * 100}%"></i></div></td><td>${nf(x.salv)}</td><td>${x.msg || '—'}</td><td>${x.vendas || '—'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="mk-vazio">Sem métricas anotadas ainda.</div>';
  };
  const k = MK.resOrdem;
  const val = p => k === 'eng' ? eng(p) : k === 'data' ? p.data : p['m_' + k];
  const ord = [...pubs].sort((a, b) => { const x = val(a), y = val(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * (MK.resDesc ? -1 : 1); });
  const top = [...com].sort((a, b) => (eng(b) || 0) - (eng(a) || 0)).slice(0, 3);
  const COLS = [['data', 'Data'], ['alcance', 'Alcance'], ['eng', 'Engaj.'], ['curtidas', 'Curtidas'], ['comentarios', 'Coment.'], ['salvamentos', 'Salvam.'], ['compartilhamentos', 'Compart.'], ['mensagens', 'Mensag.'], ['vendas', 'Vendas']];
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Resultados dos posts</div>
      <div class="seg">${[['30', '30 dias'], ['90', '90 dias'], ['365', '12 meses'], ['tudo', 'Tudo']].map(([v, l]) => `<button class="${MK.resPeriodo === v ? 'on' : ''}" onclick="CP.mk.resPeriodo('${v}')">${l}</button>`).join('')}</div></div>
    ${barraFiltros({ semStatus: true })}
    <div class="metrics mk-metrics mk-res-num">
      <div class="metric mp"><div class="ml">Publicados</div><div class="mv">${pubs.length}</div></div>
      <div class="metric mb"><div class="ml">Alcance médio</div><div class="mv">${nf(media(com, p => p.m_alcance))}</div></div>
      <div class="metric mg"><div class="ml">Engajamento médio</div><div class="mv">${pf(media(com, eng))}</div></div>
      <div class="metric"><div class="ml">Mensagens</div><div class="mv">${nf(com.reduce((s, p) => s + (p.m_mensagens || 0), 0))}</div></div>
      <div class="metric"><div class="ml">Vendas atribuídas</div><div class="mv">${nf(com.reduce((s, p) => s + (p.m_vendas || 0), 0))}</div></div>
    </div>
    ${pubs.length > com.length ? `<div class="mk-sec"><div class="warn">${pubs.length - com.length} post${pubs.length - com.length > 1 ? 's' : ''} publicado${pubs.length - com.length > 1 ? 's' : ''} sem resultado anotado. Abra o post e preencha "Resultado do post".</div></div>` : ''}
    ${top.length ? `<div class="mk-grupo-tit">Melhores do período (engajamento)</div><div class="mk-top3">${top.map((p, i) => { const c = capa(p.id); return `<div class="mk-top" onclick="CP.mk.post('${p.id}')" style="--cor:${corAcao(p.acao_id)}">
        <span class="mk-top-n">${i + 1}</span>${c ? img(c.thumb, 'mk-top-img') : `<div class="mk-top-img gp-sem"><i class="ti ti-${ICONE_CANAL[p.canal]}"></i></div>`}
        <div><div class="in" style="white-space:normal">${esc(p.titulo)}</div><div class="is">${label(CANAIS_POST, p.canal)} · ${dataBR(p.data)}${pilar(p.pilar_id) ? ' · ' + esc(pilar(p.pilar_id).nome) : ''}</div>
        <div class="is"><b>${pf(eng(p))}</b> engajamento · ${nf(p.m_alcance)} alcance · ${nf(p.m_salvamentos)} salvamentos</div></div></div>`; }).join('')}</div>` : ''}
    <div class="mk-res-grupos">
      <div class="card mk-card"><div class="card-title"><i class="ti ti-category"></i> Por pilar</div>${agrupar(p => p.pilar_id, k2 => pilar(k2)?.nome || 'Sem pilar', k2 => pilar(k2)?.cor || 'var(--text3)')}</div>
      <div class="card mk-card"><div class="card-title"><i class="ti ti-device-mobile"></i> Por canal</div>${agrupar(p => p.canal, k2 => label(CANAIS_POST, k2), () => 'var(--c1)')}</div>
    </div>
    <div class="card mk-card"><div class="card-title"><i class="ti ti-list"></i> Todos os publicados <span class="right">clique no título da coluna para ordenar</span></div>
      <div style="overflow-x:auto"><table class="mk-cmp"><thead><tr><th onclick="CP.mk.resOrdem('titulo')">Post</th>${COLS.map(([c, l]) => `<th class="${k === c ? 'on' : ''}" onclick="CP.mk.resOrdem('${c}')">${l}${k === c ? (MK.resDesc ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead>
      <tbody>${ord.map(p => `<tr onclick="CP.mk.post('${p.id}')" style="cursor:pointer"><td class="mk-cmp-nome"><span class="mk-pt" style="--cor:${corAcao(p.acao_id)}"></span>${esc(p.titulo)}<div class="is">${label(CANAIS_POST, p.canal)}${pilar(p.pilar_id) ? ' · ' + esc(pilar(p.pilar_id).nome) : ''}</div></td>
        <td>${dataBR(p.data).slice(0, 5)}</td><td>${nf(p.m_alcance)}</td><td><b>${pf(eng(p))}</b></td>${['curtidas', 'comentarios', 'salvamentos', 'compartilhamentos', 'mensagens', 'vendas'].map(m => `<td>${nf(p['m_' + m])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="10" class="mk-vazio">Nenhum post publicado no período.</td></tr>'}</tbody></table></div></div>
    <div class="is mk-legenda mk-sec">Engajamento = (curtidas + comentários + salvamentos + compartilhamentos) ÷ alcance. Salvamentos e mensagens costumam indicar interesse real de compra.</div>`;
}
mk.resPeriodo = v => { MK.resPeriodo = v; resultados(); };
mk.resOrdem = c => { if (c === 'titulo') return; if (MK.resOrdem === c) MK.resDesc = !MK.resDesc; else { MK.resOrdem = c; MK.resDesc = true; } resultados(); };

/* ============ produção (quadro por situação) ============ */
function producao() {
  const ps = filtrar(D.posts);
  const ordemCol = l => [...l].sort((a, b) => (a.data || '9999') < (b.data || '9999') ? -1 : 1);
  const atras = ps.filter(atrasado).length, perto = ps.filter(pertoSemPronto).length;
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Produção dos posts</div>
      <div class="mk-resumo" style="margin:0">${atras ? `<span class="alerta"><b>${atras}</b> atrasado${atras > 1 ? 's' : ''}</span>` : ''}${perto ? `<span class="aviso"><b>${perto}</b> sai${perto > 1 ? 'em' : ''} em até 3 dias e ainda não está pronto</span>` : ''}</div></div>
    ${barraFiltros({ semStatus: true })}
    <div class="mk-kanban" style="--cols:${STATUS_POST.length}">${STATUS_POST.map(([st, l]) => {
      const col = ordemCol(ps.filter(p => p.status === st));
      const lim = st === 'publicado' ? 30 : 999;
      return `<div class="mk-col st-${st}" ${alvo('status', st)}>
        <div class="mk-col-cab"><i></i><b>${l}</b><span>${col.length}</span></div>
        ${st === 'ideia' ? `<input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mk.ideiaRapida(this)">` : ''}
        ${(st === 'publicado' ? col.reverse() : col).slice(0, lim).map(p => cartao(p, 'k')).join('') || '<div class="mk-vazio">Arraste um post para cá</div>'}
        ${col.length > lim ? `<div class="is" style="text-align:center">e mais ${col.length - lim} publicados</div>` : ''}
      </div>`;
    }).join('')}</div>
    <div class="is mk-legenda">Arraste o cartão para outra coluna para mudar a situação. Vermelho = data já passou e o post não está agendado nem publicado. Amarelo = sai em até 3 dias e ainda está em ideia ou roteiro.</div>`;
}

/* ============ ações: cartões, linha do tempo e comparação ============ */
function telaAcoes() {
  if (!largo() && MK.acoesVista === 'linha') MK.acoesVista = 'cartoes';
  if (!isAdmin() && MK.acoesVista === 'comparar') MK.acoesVista = 'cartoes';
  const VISTAS = [['cartoes', 'layout-grid', 'Cartões'], ['linha', 'timeline', 'Linha do tempo'], ['comparar', 'table', 'Comparar']];
  $('mk-corpo').innerHTML = `<div class="mk-topo"><div class="mk-per-tit">Ações de marketing</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <div class="seg">${VISTAS.filter(v => (largo() || v[0] !== 'linha') && (isAdmin() || v[0] !== 'comparar')).map(([k, i, l]) => `<button class="${MK.acoesVista === k ? 'on' : ''}" onclick="CP.mk.acoesVista('${k}')"><i class="ti ti-${i}"></i> ${l}</button>`).join('')}</div>
        <button class="btn-sec mk-btn-auto" onclick="CP.mk.editarAcao()"><i class="ti ti-plus"></i> Nova ação</button></div></div>
    <div id="mk-acoes-corpo"></div>`;
  ({ cartoes: cartoesAcoes, linha: linhaDoTempo, comparar: compararAcoes })[MK.acoesVista]();
}
mk.acoesVista = v => { MK.acoesVista = v; lsSet('cp-acoes-vista', v); telaAcoes(); };

function cartoesAcoes() {
  const hj = hoje();
  const grupos = [['Em andamento', a => a.status === 'em_andamento'], ['Planejadas', a => a.status === 'planejada'], ['Concluídas e canceladas', a => ['concluida', 'cancelada'].includes(a.status)]];
  $('mk-acoes-corpo').innerHTML = `
    ${grupos.map(([g, f]) => {
      const l = acoesMkt().filter(f);
      if (!l.length) return '';
      return `<div class="mk-grupo-tit">${g} <span>${l.length}</span></div><div class="mk-acoes">${l.map(a => {
        const t = D.tarefas.filter(x => x.acao_id === a.id), tf = t.filter(x => x.status === 'feito').length;
        const atrasadas = t.filter(x => x.status !== 'feito' && x.prazo && x.prazo < hj).length;
        const p = D.posts.filter(x => x.acao_id === a.id), pp = p.filter(x => x.status === 'publicado').length;
        const prev = soma(D.orc.filter(x => x.acao_id === a.id && x.status !== 'cancelado'), 'valor_previsto');
        const prox = p.filter(x => x.data && x.data >= hj).sort((x, y) => x.data < y.data ? -1 : 1)[0];
        return `<div class="mk-acao-card" style="--cor:${a.cor || '#8a6d3b'}" onclick="CP.mk.abrir('${a.id}')">
          <div class="mk-acao-cab"><div><div class="in" style="font-size:16px;white-space:normal">${esc(a.nome)}</div>
            <div class="is">${label(TIPOS_ACAO, a.tipo)} · ${periodo(a)}</div></div>
            <span class="badge ${COR_ACAO[a.status]}">${label(STATUS_ACAO, a.status)}</span></div>
          ${a.mensagem ? `<div class="mk-acao-msg">"${esc(a.mensagem)}"</div>` : ''}
          <div class="mk-acao-nums">
            <span><i class="ti ti-checkbox"></i> ${tf}/${t.length} tarefas${atrasadas ? ` <b style="color:var(--c5)">(${atrasadas} atrasada${atrasadas > 1 ? 's' : ''})</b>` : ''}</span>
            <span><i class="ti ti-photo"></i> ${pp}/${p.length} posts</span>
            ${prev && isAdmin() ? `<span><i class="ti ti-coin"></i> ${brl(prev)}</span>` : ''}
          </div>
          ${t.length ? `<div class="prog" style="height:5px"><div class="pf" style="width:${tf / t.length * 100}%;background:var(--cor)"></div></div>` : ''}
          ${prox ? `<div class="is" style="margin-top:8px">Próximo post: ${diaSemana(prox.data)} ${dataBR(prox.data)} · ${esc(prox.titulo)}</div>` : ''}
        </div>`;
      }).join('')}</div>`;
    }).join('')}`;
}

/* ---------- linha do tempo do ano ---------- */
const diasNoAno = y => (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 366 : 365;
const diaDoAno = d => Math.round((dt(d) - new Date(Number(d.slice(0, 4)), 0, 1)) / 864e5);
const dataDoDia = (y, n) => { const x = new Date(y, 0, 1); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
function anoPadrao() {
  const y = Number(hoje().slice(0, 4));
  if (acoesMkt().some(a => a.inicio && a.inicio.startsWith(String(y)))) return y;
  const prox = acoesMkt().map(a => a.inicio).filter(d => d && d > hoje()).sort()[0];
  return prox ? Number(prox.slice(0, 4)) : y;
}
function linhaDoTempo() {
  if (!MK.ano) MK.ano = anoPadrao();
  const y = MK.ano, nd = diasNoAno(y), ini = `${y}-01-01`, fim = `${y}-12-31`;
  const pct = d => diaDoAno(d) / nd * 100;
  const lista = acoesMkt().filter(a => MK.mostrarConcluidas || !['concluida', 'cancelada'].includes(a.status));
  const noAno = lista.filter(a => a.inicio && a.inicio <= fim && (a.fim || a.inicio) >= ini).sort((a, b) => a.inicio < b.inicio ? -1 : 1);
  const semData = lista.filter(a => !a.inicio);
  const hj = hoje();
  const meses = Array.from({ length: 12 }, (_, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`; return { m, esq: pct(m + '-01'), larg: (Number(fimMes(m).slice(8))) / nd * 100 }; });
  const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  $('mk-acoes-corpo').innerHTML = `
    <div class="mk-topo" style="padding-top:0">
      <div class="mk-nav-per"><button class="iconbtn" onclick="CP.mk.ano(-1)"><i class="ti ti-chevron-left"></i></button><b class="mk-per-tit">${y}</b><button class="iconbtn" onclick="CP.mk.ano(1)"><i class="ti ti-chevron-right"></i></button></div>
      <label class="mk-check"><input type="checkbox" ${MK.mostrarConcluidas ? 'checked' : ''} onchange="CP.mk.tgConcluidas()"> Mostrar concluídas e canceladas</label>
    </div>
    <div class="mk-tl">
      <div class="mk-tl-linha cab"><div class="mk-tl-nome"></div><div class="mk-tl-trilho">${meses.map((o, i) => `<div class="mk-tl-mes" style="left:${o.esq}%;width:${o.larg}%">${MES3[i]}</div>`).join('')}</div></div>
      ${noAno.map(a => {
        const a0 = a.inicio < ini ? ini : a.inicio, a1 = (a.fim || a.inicio) > fim ? fim : (a.fim || a.inicio);
        const esq = pct(a0), larg = Math.max(0.5, (diaDoAno(a1) - diaDoAno(a0) + 1) / nd * 100);
        const ps = D.posts.filter(p => p.acao_id === a.id && p.data && p.data >= ini && p.data <= fim);
        return `<div class="mk-tl-linha"><div class="mk-tl-nome" onclick="CP.mk.abrir('${a.id}')" title="${esc(a.nome)} · ${periodo(a)}"><span class="mk-pt" style="--cor:${a.cor}"></span>${esc(a.nome)}</div>
          <div class="mk-tl-trilho">
            ${meses.map(o => `<div class="mk-tl-grade" style="left:${o.esq}%"></div>`).join('')}
            ${hj >= ini && hj <= fim ? `<div class="mk-tl-hoje" style="left:${pct(hj)}%"></div>` : ''}
            <div class="mk-tl-barra st-a-${a.status} ${larg < 7 ? 'curta' : ''}" style="--cor:${a.cor};left:${esq}%;width:${larg}%" data-id="${a.id}" onmousedown="CP.mk.tlInicio(event,'${a.id}','mover')">
              <span class="mk-tl-alca e" onmousedown="event.stopPropagation();CP.mk.tlInicio(event,'${a.id}','ini')"></span>
              <span class="mk-tl-txt">${esc(a.nome)}</span>
              <span class="mk-tl-alca d" onmousedown="event.stopPropagation();CP.mk.tlInicio(event,'${a.id}','fim')"></span>
            </div>
            ${ps.map(p => `<div class="mk-tl-post st-${p.status}" style="left:${pct(p.data)}%" title="${dataBR(p.data)} · ${esc(p.titulo)} · ${label(STATUS_POST, p.status)}" onclick="CP.mk.post('${p.id}')"></div>`).join('')}
          </div></div>`;
      }).join('') || '<div class="empty">Nenhuma ação com data neste ano.</div>'}
      <div class="mk-tl-linha cab rodape"><div class="mk-tl-nome"></div><div class="mk-tl-trilho">${hj >= ini && hj <= fim ? `<div class="mk-tl-hoje-txt" style="left:${pct(hj)}%">hoje</div>` : ''}</div></div>
    </div>
    <div class="is mk-legenda">Arraste a barra para mudar as datas da ação; puxe as pontas para mudar só o início ou só o fim. Os pontinhos embaixo são os posts (cor da situação). Clique no nome para abrir a ação.</div>
    ${semData.length ? `<div class="card mk-card"><div class="card-title">Ações sem data (${semData.length})</div>${semData.map(a => `<div class="item"><span class="mk-pt" style="--cor:${a.cor}"></span><div class="im click" onclick="CP.mk.abrir('${a.id}')"><div class="in">${esc(a.nome)}</div><div class="is">${label(TIPOS_ACAO, a.tipo)}</div></div><button class="btn-link" onclick="CP.mk.editarAcao('${a.id}')">Definir datas</button></div>`).join('')}</div>` : ''}`;
}
mk.ano = n => { MK.ano += n; linhaDoTempo(); };
mk.tgConcluidas = () => { MK.mostrarConcluidas = !MK.mostrarConcluidas; linhaDoTempo(); };

// arrastar a barra da ação (mover, ou puxar início/fim)
let TL = null;
mk.tlInicio = (e, id, modo) => {
  if (e.button !== 0) return;
  e.preventDefault();
  const a = acao(id), barra = e.target.closest('.mk-tl-barra'), trilho = barra.parentElement;
  TL = { id, modo, x0: e.clientX, pxDia: trilho.getBoundingClientRect().width / diasNoAno(MK.ano), barra, ini: a.inicio, fim: a.fim || a.inicio, d: 0, esq0: parseFloat(barra.style.left), larg0: parseFloat(barra.style.width) };
  document.body.classList.add('tl-arrastando');
  window.addEventListener('mousemove', tlMove);
  window.addEventListener('mouseup', tlFim, { once: true });
};
function tlMove(e) {
  if (!TL) return;
  const d = Math.round((e.clientX - TL.x0) / TL.pxDia);
  if (d === TL.d) return;
  TL.d = d;
  const nd = diasNoAno(MK.ano), dp = d / nd * 100;
  let ini = TL.ini, fim = TL.fim;
  if (TL.modo === 'mover') { ini = somaDias(TL.ini, d); fim = somaDias(TL.fim, d); TL.barra.style.left = (TL.esq0 + dp) + '%'; }
  if (TL.modo === 'ini') { ini = somaDias(TL.ini, d); if (ini > fim) ini = fim; const real = diaDoAno(ini) - diaDoAno(TL.ini); TL.barra.style.left = (TL.esq0 + real / nd * 100) + '%'; TL.barra.style.width = Math.max(0.5, TL.larg0 - real / nd * 100) + '%'; }
  if (TL.modo === 'fim') { fim = somaDias(TL.fim, d); if (fim < ini) fim = ini; const real = diaDoAno(fim) - diaDoAno(TL.fim); TL.barra.style.width = Math.max(0.5, TL.larg0 + real / nd * 100) + '%'; }
  TL.novo = { ini, fim };
  TL.barra.querySelector('.mk-tl-txt').textContent = `${dataBR(ini).slice(0, 5)} a ${dataBR(fim).slice(0, 5)}`;
}
async function tlFim() {
  window.removeEventListener('mousemove', tlMove);
  document.body.classList.remove('tl-arrastando');
  const t = TL; TL = null;
  if (!t) return;
  if (!t.d || !t.novo) { if (t.modo === 'mover') mk.abrir(t.id); return; }
  const a = acao(t.id), antes = { inicio: a.inicio, fim: a.fim };
  const o = { inicio: t.novo.ini, fim: t.novo.fim };
  Object.assign(a, o);
  linhaDoTempo();
  const { error } = await sb.from('acoes').update(o).eq('id', t.id);
  if (error) { Object.assign(a, antes); linhaDoTempo(); return toast('Não foi possível mudar as datas', true); }
  toast(`${a.nome}: ${dataBR(o.inicio)} a ${dataBR(o.fim)}`);
}

/* ---------- comparação entre ações ---------- */
async function compararAcoes() {
  $('mk-acoes-corpo').innerHTML = '<div class="loading">Carregando…</div>';
  const vendas = await vendasAcoes();
  const linhas = acoesMkt().map(a => {
    const vs = vendas.filter(v => v.acao_id === a.id);
    const ps = D.posts.filter(p => p.acao_id === a.id);
    const ts = D.tarefas.filter(t => t.acao_id === a.id);
    const prev = soma(D.orc.filter(x => x.acao_id === a.id && x.status !== 'cancelado'), 'valor_previsto');
    const gasto = soma(D.gastos.filter(x => x.acao_id === a.id), 'valor');
    const fat = soma(vs, 'total'), desc = soma(vs, 'desconto_valor');
    const inv = gasto + desc;
    return { a, inicio: a.inicio || '9999', posts: ps.length, pub: ps.filter(p => p.status === 'publicado').length,
      tarefas: ts.length ? Math.round(ts.filter(t => t.status === 'feito').length / ts.length * 100) : null,
      prev, gasto, vendas: vs.length, clientes: new Set(vs.map(v => v.cliente_id)).size, fat, desc,
      ticket: vs.length ? fat / vs.length : null, retorno: inv > 0 ? fat / inv : null, custoVenda: vs.length && gasto ? gasto / vs.length : null };
  });
  const COLS = [['nome', 'Ação'], ['inicio', 'Período'], ['posts', 'Posts'], ['tarefas', 'Tarefas feitas'], ['prev', 'Orçamento'], ['gasto', 'Gasto'], ['vendas', 'Vendas'], ['clientes', 'Clientes'], ['fat', 'Faturamento'], ['desc', 'Descontos'], ['ticket', 'Ticket médio'], ['custoVenda', 'Custo por venda'], ['retorno', 'Retorno por R$ 1']];
  const k = MK.cmpOrdem;
  linhas.sort((x, y) => {
    const vx = k === 'nome' ? x.a.nome : x[k], vy = k === 'nome' ? y.a.nome : y[k];
    if (vx == null && vy == null) return 0; if (vx == null) return 1; if (vy == null) return -1;
    return (vx < vy ? -1 : vx > vy ? 1 : 0) * (MK.cmpDesc ? -1 : 1);
  });
  const max = c => Math.max(1, ...linhas.map(l => l[c] || 0));
  const barra = (v, c, txt) => `<div class="mk-cmp-cel"><span>${txt}</span>${v ? `<i style="width:${v / max(c) * 100}%"></i>` : ''}</div>`;
  $('mk-acoes-corpo').innerHTML = `<div class="mk-cmp-wrap"><table class="mk-cmp">
    <thead><tr>${COLS.map(([c, l]) => `<th onclick="CP.mk.cmpOrdenar('${c}')" class="${k === c ? 'on' : ''}">${l}${k === c ? (MK.cmpDesc ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(l => `<tr>
      <td class="mk-cmp-nome" onclick="CP.mk.abrir('${l.a.id}')"><span class="mk-pt" style="--cor:${l.a.cor}"></span>${esc(l.a.nome)}<div class="is">${label(STATUS_ACAO, l.a.status)}</div></td>
      <td class="is">${l.a.inicio ? periodo(l.a) : '—'}</td>
      <td>${l.posts ? `${l.pub}/${l.posts}` : '—'}</td>
      <td>${l.tarefas != null ? l.tarefas + '%' : '—'}</td>
      <td>${l.prev ? brl(l.prev) : '—'}</td>
      <td>${barra(l.gasto, 'gasto', l.gasto ? brl(l.gasto) : '—')}</td>
      <td>${l.vendas || '—'}</td>
      <td>${l.clientes || '—'}</td>
      <td>${barra(l.fat, 'fat', l.fat ? brl(l.fat) : '—')}</td>
      <td>${l.desc ? brl(l.desc) : '—'}</td>
      <td>${l.ticket ? brl(l.ticket) : '—'}</td>
      <td>${l.custoVenda ? brl(l.custoVenda) : '—'}</td>
      <td>${l.retorno ? `<b class="${l.retorno >= 3 ? 'bom' : l.retorno < 1 ? 'ruim' : ''}">${brl(l.retorno)}</b>` : '—'}</td>
    </tr>`).join('')}</tbody></table></div>
    <div class="is mk-legenda" style="padding:0 16px">Clique no título da coluna para ordenar. "Retorno por R$ 1" = faturamento ÷ (gasto lançado no financeiro + descontos concedidos). Vendas contam quando a ação foi escolhida como origem do desconto na venda.</div>`;
}
mk.cmpOrdenar = c => { if (MK.cmpOrdem === c) MK.cmpDesc = !MK.cmpDesc; else { MK.cmpOrdem = c; MK.cmpDesc = !['nome', 'inicio'].includes(c); } compararAcoes(); };

/* ============ página da ação ============ */
mk.abrir = id => { MK.acaoId = id; MK.acaoAba = 'geral'; desenhar(); $('scroll').scrollTop = 0; };
mk.voltar = () => { MK.acaoId = null; desenhar(); };
mk.acaoAba = a => { MK.acaoAba = a; paginaAcao(); };

function paginaAcao() {
  const a = acao(MK.acaoId);
  if (!a) { MK.acaoId = null; return desenhar(); }
  const ABAS = [['geral', 'Visão geral'], ['tarefas', 'Tarefas'], ['posts', 'Posts'], ...(isAdmin() ? [['orcamento', 'Orçamento']] : [])];
  $('mk-corpo').innerHTML = `
    <div class="mk-acao-topo" style="--cor:${a.cor || '#8a6d3b'}">
      <button class="iconbtn" onclick="CP.mk.voltar()" title="Voltar"><i class="ti ti-arrow-left"></i></button>
      <div style="flex:1;min-width:0"><div class="mk-acao-nome">${esc(a.nome)}</div>
      <div class="is">${label(TIPOS_ACAO, a.tipo)} · ${periodo(a)}</div></div>
      <button class="iconbtn" onclick="CP.mk.editarAcao('${a.id}')" title="Editar ação"><i class="ti ti-pencil"></i></button>
    </div>
    <div class="tabs" style="padding-top:6px">${STATUS_ACAO.map(([k, l]) => `<button class="chip sm ${a.status === k ? 'on' : ''}" onclick="CP.mk.statusAcao('${k}')">${l}</button>`).join('')}</div>
    ${largo() ? `<div class="mk-a3">
        <div class="mk-a3-col">${blocoBriefing(a)}</div>
        <div class="mk-a3-col"><div id="mk-a-posts"></div><div id="mk-a-tarefas"></div></div>
        <div class="mk-a3-col"><div class="card mk-card" id="mk-result"></div>${blocoPostsAcao(a)}${isAdmin() ? '<div id="mk-a-orc"></div>' : ''}</div>
      </div>`
    : `<div class="tabs">${ABAS.map(([k, l]) => `<button class="chip ${MK.acaoAba === k ? 'on' : ''}" onclick="CP.mk.acaoAba('${k}')">${l}</button>`).join('')}</div>
    <div id="mk-acao"></div>`}`;
  if (largo()) { acaoPosts(a); acaoTarefas(a); if (isAdmin()) acaoOrcamento(a); resultadoAcao(a); }
  else ({ geral: acaoGeral, tarefas: acaoTarefas, posts: acaoPosts, orcamento: acaoOrcamento })[MK.acaoAba](a);
}
// onde cada parte da ação é desenhada: colunas no computador, abas no celular
const elDe = parte => $(largo() ? `mk-a-${parte}` : 'mk-acao');

function blocoBriefing(a) {
  const campo = (t, v, it) => v ? `<div class="mk-brief-it"><div class="is">${t}</div><div class="${it ? 'mk-brief-msg' : ''}">${esc(v)}</div></div>` : '';
  const vazio = !a.objetivo && !a.publico && !a.mensagem && !a.oferta;
  return `<div class="card mk-card mk-brief" style="--cor:${a.cor || '#8a6d3b'}">
    <div class="card-title"><i class="ti ti-flag"></i> Briefing <button class="btn-link right" style="padding:0" onclick="CP.mk.editarAcao('${a.id}')">editar</button></div>
    ${campo('Objetivo', a.objetivo)}${campo('Público', a.publico)}${campo('Mensagem central', a.mensagem, true)}${campo('Oferta e condições', a.oferta)}
    ${vazio ? '<div class="empty" style="padding:8px">Preencha objetivo, público, mensagem e oferta para ter tudo à mão na hora de criar os posts.</div>' : ''}
    <div class="mk-brief-dados">
      ${a.desconto_padrao ? `<span><i class="ti ti-discount"></i> ${inputNum(a.desconto_padrao)}% de desconto</span>` : ''}
      ${a.meta_vendas ? `<span><i class="ti ti-target"></i> meta ${a.meta_vendas} vendas</span>` : ''}
      ${a.colecao ? `<span><i class="ti ti-hanger"></i> ${esc(a.colecao)}</span>` : ''}
      ${a.responsavel ? `<span><i class="ti ti-user"></i> ${esc(a.responsavel)}</span>` : ''}
    </div>
  </div>`;
}
function blocoPostsAcao(a) {
  const ps = D.posts.filter(p => p.acao_id === a.id);
  if (!ps.length) return '';
  const por = STATUS_POST.map(([v, l]) => ({ v, l, n: ps.filter(p => p.status === v).length })).filter(o => o.n);
  return `<div class="card mk-card"><div class="card-title"><i class="ti ti-photo"></i> Posts por situação <span class="right">${ps.length}</span></div>
    <div class="mk-pilares-barra">${por.map(o => `<div class="st-${o.v}" style="flex:${o.n};background:var(--st)" title="${o.l}: ${o.n}"></div>`).join('')}</div>
    <div class="mk-pilares-leg">${por.map(o => `<span class="st-${o.v}"><i style="background:var(--st)"></i>${o.l} <b>${o.n}</b></span>`).join('')}</div>
    ${D.pilares.length ? equilibrioPilares(ps, 'Pilares desta ação') : ''}
  </div>`;
}
async function resultadoAcao(a) {
  const el = () => $('mk-result');
  if (!el()) return;
  el().innerHTML = '<div class="card-title"><i class="ti ti-chart-bar"></i> Resultados</div><div class="loading" style="padding:10px">Carregando…</div>';
  const vendas = await vendasAcoes();
  const ok = vendas.filter(v => v.acao_id === a.id);
  let col = null;
  if (a.colecao) {
    const itens = await q(sb.from('venda_itens').select('qtd,preco_unit,venda_id,vendas!inner(cancelada)').eq('colecao', a.colecao).range(0, 9999));
    const ok2 = itens.filter(i => !i.vendas?.cancelada);
    col = { pecas: soma(ok2, 'qtd'), valor: ok2.reduce((s2, i) => s2 + i.qtd * i.preco_unit, 0) };
  }
  if (!el() || MK.acaoId !== a.id) return;
  const n = ok.length, meta = a.meta_vendas;
  el().innerHTML = `<div class="card-title"><i class="ti ti-chart-bar"></i> Resultados</div>
    ${a.usa_em_vendas || n ? `<div class="row"><span class="muted">Vendas com esta ação</span><span>${n}${meta ? ` de ${meta}` : ''}</span></div>
      ${meta ? `<div class="prog" style="margin-bottom:8px"><div class="pf" style="width:${Math.min(100, n / meta * 100)}%"></div></div>` : ''}
      <div class="row"><span class="muted">Faturamento</span><span>${brl(soma(ok, 'total'))}</span></div>
      <div class="row"><span class="muted">Clientes</span><span>${new Set(ok.map(v => v.cliente_id)).size}</span></div>
      <div class="row"><span class="muted">Descontos concedidos</span><span>${brl(soma(ok, 'desconto_valor'))}</span></div>` : ''}
    ${col ? `<div class="row"><span class="muted">Peças da coleção "${esc(a.colecao)}" vendidas</span><span>${col.pecas}</span></div>
      <div class="row"><span class="muted">Valor das peças da coleção (antes do desconto)</span><span>${brl(col.valor)}</span></div>` : ''}
    ${!a.usa_em_vendas && !n && !col ? `<div class="is">Esta ação não gera vendas diretas. ${a.tipo === 'capsula' ? 'Ligue uma coleção no lápis para medir as peças vendidas.' : 'O resultado aparece no aquecimento das outras ações.'}</div>` : ''}`;
}
mk.statusAcao = async st => {
  await q(sb.from('acoes').update({ status: st }).eq('id', MK.acaoId));
  acao(MK.acaoId).status = st;
  paginaAcao();
};

function acaoGeral(a) {
  const prev = soma(D.orc.filter(x => x.acao_id === a.id && x.status !== 'cancelado'), 'valor_previsto');
  const gasto = soma(D.gastos.filter(x => x.acao_id === a.id), 'valor');
  $('mk-acao').innerHTML = `${blocoBriefing(a)}
    <div class="card mk-card" id="mk-result"></div>
    ${blocoPostsAcao(a)}
    ${!isAdmin() ? '' : `<div class="card mk-card">
      <div class="card-title"><i class="ti ti-coin"></i> Orçamento</div>
      <div class="row"><span class="muted">Previsto</span><span>${brl(prev)}</span></div>
      <div class="row"><span class="muted">Gasto lançado no financeiro</span><span>${brl(gasto)}</span></div>
      ${prev ? `<div class="prog"><div class="pf" style="width:${Math.min(100, gasto / prev * 100)}%;background:${gasto > prev ? 'var(--c5)' : 'var(--c1)'}"></div></div>` : ''}
    </div>`}`;
  resultadoAcao(a);
}

mk.editarAcao = id => {
  const a = id ? acao(id) : { tipo: 'campanha', status: 'planejada', ativo: true, usa_em_vendas: false, cor: PALETA[S.acoes.length % PALETA.length] };
  const cols = [...new Set(S.produtos.map(p => p.colecao).filter(Boolean))];
  abrirModal(`<h3>${id ? 'Editar ação' : 'Nova ação'}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome</label><input id="ea-nome" value="${esc(a.nome)}"></div>
    <div class="field"><label>Cor no calendário</label><div class="mk-cores" id="ea-cor">${PALETA.map(c => `<button class="${(a.cor || '') === c ? 'on' : ''}" style="background:${c}" data-v="${c}" onclick="CP.mk.escolherCor(this)"></button>`).join('')}</div></div>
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
    <div class="field"><label>Oferta e condições</label><textarea id="ea-oferta" placeholder="Ex.: 20% na primeira semana, cupom SORTE, parcelamento em 6x">${esc(a.oferta)}</textarea></div>
    <div class="r2">
      <div class="field"><label>Meta de vendas</label><input id="ea-meta" inputmode="numeric" value="${a.meta_vendas ?? ''}"></div>
      <div class="field"><label>Desconto padrão (%)</label><input id="ea-desc" inputmode="decimal" value="${inputNum(a.desconto_padrao)}"></div>
    </div>
    <div class="field"><label>Coleção ligada (opcional)</label><input id="ea-col" list="ea-col-l" value="${esc(a.colecao)}"><datalist id="ea-col-l">${cols.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <span class="hint">Use o mesmo nome da coleção dos produtos para medir as peças vendidas (ex.: cápsulas).</span></div>
    <div class="toggle" onclick="CP.mk.tg('ea-vendas')"><span>Aparece como origem de desconto nas vendas</span><span id="ea-vendas" data-on="${a.usa_em_vendas ? 1 : 0}">${sw(a.usa_em_vendas)}</span></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarAcao('${id || ''}')">Salvar</button></div>`);
};
mk.escolherCor = el => { document.querySelectorAll('#ea-cor button').forEach(b => b.classList.remove('on')); el.classList.add('on'); };
mk.tg = elId => { const el = $(elId); const on = el.dataset.on !== '1'; el.dataset.on = on ? '1' : '0'; el.innerHTML = sw(on); };
mk.salvarAcao = async id => {
  const o = {
    nome: $('ea-nome').value.trim(), tipo: $('ea-tipo').value, responsavel: $('ea-resp').value.trim() || null,
    cor: document.querySelector('#ea-cor button.on')?.dataset.v || null,
    inicio: $('ea-ini').value || null, fim: $('ea-fim').value || null,
    objetivo: $('ea-obj').value.trim() || null, publico: $('ea-pub').value.trim() || null, mensagem: $('ea-msg').value.trim() || null,
    oferta: $('ea-oferta').value.trim() || null,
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
  const atr = t.status !== 'feito' && t.prazo && t.prazo < hoje();
  const feito = t.status === 'feito';
  return `<div class="item">
    <button class="delbtn" style="color:${feito ? 'var(--c2)' : 'var(--text3)'};font-size:22px" onclick="CP.mk.tgTarefa('${t.id}')"><i class="ti ti-${feito ? 'circle-check-filled' : t.status === 'fazendo' ? 'progress' : 'circle'}"></i></button>
    <div class="im" style="cursor:pointer" onclick="CP.mk.tarefa('${t.id}')">
      <div class="in" style="white-space:normal;${feito ? 'text-decoration:line-through;color:var(--text3)' : ''}">${esc(t.titulo)}</div>
      <div class="is">${mostrarAcao && acao(t.acao_id) ? `<span class="mk-pt" style="--cor:${corAcao(t.acao_id)}"></span>${esc(acao(t.acao_id).nome)} · ` : ''}${t.prazo ? `<span style="${atr ? 'color:var(--c5);font-weight:600' : ''}">${atr ? 'atrasada · ' : ''}${dataBR(t.prazo)}</span>` : 'sem prazo'}${t.responsavel ? ' · ' + esc(t.responsavel) : ''}${t.status === 'fazendo' ? ' · <span class="badge bb">fazendo</span>' : ''}</div>
      ${obsT(t)}
    </div></div>`;
}
function acaoTarefas(a) {
  const ts = D.tarefas.filter(t => t.acao_id === a.id);
  const abertas = ts.filter(t => t.status !== 'feito'), feitas = ts.filter(t => t.status === 'feito');
  if (largo()) {
    elDe('tarefas').innerHTML = `<div class="card mk-card"><div class="card-title"><i class="ti ti-checkbox"></i> Tarefas <span class="right">${feitas.length}/${ts.length}</span></div>
      <input class="inp mk-ideia" id="nt-titulo" placeholder="+ Nova tarefa (Enter)" onkeydown="if(event.key==='Enter')CP.mk.addTarefa()">
      ${abertas.map(t => linhaTarefa(t)).join('') || '<div class="mk-vazio">Nenhuma tarefa em aberto.</div>'}
      ${feitas.length ? `<details class="mk-feitas"><summary>Feitas (${feitas.length})</summary>${feitas.map(t => linhaTarefa(t)).join('')}</details>` : ''}</div>`;
    return;
  }
  elDe('tarefas').innerHTML = `<div class="sec mk-sec" style="display:flex;gap:8px;margin-bottom:12px">
      <input class="inp" id="nt-titulo" placeholder="Nova tarefa (Enter)" onkeydown="if(event.key==='Enter')CP.mk.addTarefa()">
      <button class="iconbtn" style="width:46px;height:46px;background:var(--c1);color:#fff;border:none" onclick="CP.mk.addTarefa()"><i class="ti ti-plus"></i></button></div>
    <div class="mk-duas">
      <div class="card mk-card"><div class="card-title">Em aberto (${abertas.length})</div>${abertas.length ? abertas.map(t => linhaTarefa(t)).join('') : '<div class="empty">Nenhuma tarefa em aberto.</div>'}</div>
      ${feitas.length ? `<div class="card mk-card"><div class="card-title">Feitas (${feitas.length})</div>${feitas.map(t => linhaTarefa(t)).join('')}</div>` : ''}
    </div>`;
}
mk.addTarefa = async () => {
  const titulo = $('nt-titulo').value.trim();
  if (!titulo) return;
  const t = await q(sb.from('acao_tarefas').insert({ acao_id: MK.acaoId, titulo }).select().single());
  D.tarefas.push(t);
  acaoTarefas(acao(MK.acaoId));
  $('nt-titulo').focus();
};
const redesenharTarefas = () => {
  if (MK.acaoId) return acaoTarefas(acao(MK.acaoId));
  if (MK.aba === 'tarefas') return todasTarefas();
  redesenharCorpo();
};
const salvarT = async (id, o) => {
  const t = D.tarefas.find(x => x.id === id);
  const n = await q(sb.from('acao_tarefas').update(o).eq('id', id).select().single());
  Object.assign(t, n || o);
  return t;
};
mk.tgTarefa = async id => {
  const t = D.tarefas.find(x => x.id === id);
  await salvarT(id, { status: t.status === 'feito' ? 'a_fazer' : 'feito' });
  redesenharTarefas();
};
mk.tarefa = id => {
  const t = D.tarefas.find(x => x.id === id);
  abrirModal(`<h3>Tarefa<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Tarefa</label><input id="et-titulo" value="${esc(t.titulo)}"></div>
    <div class="field"><label>Ação</label><select id="et-acao">${optSemAcao(t.acao_id)}${acoesMkt().map(a => `<option value="${a.id}" ${t.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="r2">
      <div class="field"><label>Prazo</label><input id="et-prazo" type="date" value="${t.prazo || ''}"></div>
      <div class="field"><label>Responsável</label>${selResp('et-resp', t.responsavel)}</div>
    </div>
    <div class="field"><label>Situação</label><select id="et-status">${STATUS_TAREFA.map(([v, l]) => `<option value="${v}" ${t.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label>Observações</label><textarea id="et-obs">${esc(t.obs)}</textarea></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarTarefa('${id}')">Salvar</button>
    <button class="btn-danger" onclick="CP.mk.apagarTarefa('${id}')">Excluir tarefa</button></div>`);
};
mk.salvarTarefa = async id => {
  const o = { titulo: $('et-titulo').value.trim(), acao_id: $('et-acao').value || null, prazo: $('et-prazo').value || null, responsavel: $('et-resp').value.trim() || null, status: $('et-status').value, obs: $('et-obs').value.trim() || null };
  if (!o.titulo) return toast('Informe a tarefa', true);
  await salvarT(id, o);
  fecharModal(); redesenharTarefas();
};
mk.apagarTarefa = async id => {
  if (!confirm('Excluir esta tarefa?')) return;
  await q(sb.from('acao_tarefas').delete().eq('id', id));
  D.tarefas = D.tarefas.filter(x => x.id !== id);
  fecharModal(); redesenharTarefas();
};

// observação escrita direto no cartão, sem abrir a tarefa
mk.tObsTecla = e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); }
  if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.textContent = e.currentTarget.dataset.orig; e.currentTarget.blur(); }
};
mk.tObs = async (id, el) => {
  const card = el.closest('[draggable]');
  if (card) card.draggable = true;
  const v = el.innerText.replace(/\n{3,}/g, '\n\n').trim();
  const t = D.tarefas.find(x => x.id === id);
  if (!t || v === (t.obs || '')) { el.textContent = t?.obs || ''; return; }
  el.dataset.orig = v;
  await salvarT(id, { obs: v || null });
  toast('Observação salva');
};
const obsT = t => `<div class="tc-obs" contenteditable="true" spellcheck="true" data-ph="+ observação" data-orig="${esc(t.obs || '')}"
    onclick="event.stopPropagation()" onfocus="const c=this.closest('[draggable]');if(c)c.draggable=false"
    onkeydown="CP.mk.tObsTecla(event)" onblur="CP.mk.tObs('${t.id}',this)">${esc(t.obs || '')}</div>`;

/* ============ tarefas: quadro, agenda e por pessoa ============ */
const TV = { vista: ls('cp-tar-vista', 'quadro'), fAcao: '', fResp: '', soMinhas: false, agModo: 'semana', agSemana: inicioSemana(hoje()), agMes: hoje().slice(0, 7) };
const tarefaOk = t => !t.acao_id || !!acao(t.acao_id);
const tarefasVisiveis = () => D.tarefas.filter(t => tarefaOk(t)
  && (!TV.fAcao || (TV.fAcao === '-' ? !t.acao_id : t.acao_id === TV.fAcao))
  && (!TV.fResp || (TV.fResp === '-' ? !t.responsavel : t.responsavel === TV.fResp))
  && (!TV.soMinhas || t.responsavel === S.membro?.nome));
const prazoClasse = t => t.status === 'feito' || !t.prazo ? '' : t.prazo < hoje() ? 'atras' : t.prazo <= somaDias(hoje(), 3) ? 'perto' : '';
const ordemT = (a, b) => (a.prazo || '9999') < (b.prazo || '9999') ? -1 : (a.prazo || '9999') > (b.prazo || '9999') ? 1 : (a.created_at || '') < (b.created_at || '') ? -1 : 1;

function cartaoT(t, compacto = false) {
  const a = acao(t.acao_id), pc = prazoClasse(t), feito = t.status === 'feito';
  return `<div class="tc ${pc} ${feito ? 'feito' : ''} ${compacto ? 'tc-c' : ''}" style="--cor:${a?.cor || 'var(--border2)'}" draggable="true"
      ondragstart="CP.mk.arrastarT(event,'${t.id}')" ondragend="CP.mk.fimArrastar()" onclick="CP.mk.tarefa('${t.id}')">
    <div class="tc-top">
      <button class="tc-check" onclick="event.stopPropagation();CP.mk.tgTarefa('${t.id}')" title="${feito ? 'Desmarcar' : 'Marcar como feita'}"><i class="ti ti-${feito ? 'circle-check-filled' : t.status === 'fazendo' ? 'progress' : 'circle'}"></i></button>
      <div class="tc-tit">${esc(t.titulo)}</div>
      ${t.responsavel ? `<span class="pc-av" title="${esc(t.responsavel)}">${esc(iniciais(t.responsavel))}</span>` : ''}
    </div>
    <div class="tc-info">${a ? `<span class="tc-acao">${esc(a.nome)}</span>` : ''}${t.prazo && !compacto ? `<span class="tc-prazo ${pc}">${pc === 'atras' ? 'atrasada · ' : ''}${diaSemana(t.prazo)} ${dataBR(t.prazo).slice(0, 5)}</span>` : ''}${!t.prazo && !compacto ? '<span class="tc-prazo">sem prazo</span>' : ''}</div>
    ${obsT(t)}
  </div>`;
}

let arrastandoT = null;
mk.arrastarT = (e, id) => {
  arrastandoT = id; arrastando = null;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', 't:' + id);
  document.body.classList.add('arrastando');
};
mk.sobreT = e => { if (!arrastandoT) return; e.preventDefault(); e.currentTarget.classList.add('alvo'); };
mk.soltarT = async (e, campo, valor) => {
  e.preventDefault();
  const id = arrastandoT;
  arrastandoT = null; mk.fimArrastar();
  const t = D.tarefas.find(x => x.id === id);
  if (!t) return;
  const novo = valor || null;
  if ((t[campo] || null) === novo) return;
  const antes = t[campo];
  t[campo] = novo; redesenharTarefas();
  const { error } = await sb.from('acao_tarefas').update({ [campo]: novo }).eq('id', id);
  if (error) { t[campo] = antes; redesenharTarefas(); return toast('Não foi possível mover a tarefa', true); }
  if (campo === 'status') t.concluida_em = novo === 'feito' ? new Date().toISOString() : null;
  toast(campo === 'prazo' ? (novo ? `Prazo: ${diaSemana(novo)} ${dataBR(novo)}` : 'Tarefa sem prazo') : campo === 'responsavel' ? (novo ? `Agora com ${novo}` : 'Sem responsável') : `Agora em ${label(STATUS_TAREFA, novo)}`);
  redesenharTarefas();
};
const alvoT = (campo, valor) => `ondragover="CP.mk.sobreT(event)" ondragleave="CP.mk.sai(event)" ondrop="CP.mk.soltarT(event,'${campo}','${esc(valor)}')"`;
// criar tarefa direto numa coluna (já com a situação, o prazo ou a pessoa daquela coluna)
mk.novaT = async (el, campo, valor) => {
  const titulo = el.value.trim();
  if (!titulo) return;
  const o = { titulo, status: 'a_fazer', acao_id: TV.fAcao && TV.fAcao !== '-' ? TV.fAcao : null, responsavel: TV.soMinhas ? S.membro?.nome || null : (TV.fResp && TV.fResp !== '-' ? TV.fResp : null) };
  if (campo) o[campo] = valor || null;
  el.disabled = true;
  D.tarefas.push(await q(sb.from('acao_tarefas').insert(o).select().single()));
  todasTarefas();
  const cols = [...document.querySelectorAll('.tk-nova')];
  (cols.find(x => x.dataset.k === `${campo}:${valor}`) || cols[0])?.focus();
};
const novaT = (campo, valor, ph = '+ Nova tarefa (Enter)') => `<input class="inp mk-ideia tk-nova" data-k="${campo}:${esc(valor)}" placeholder="${ph}" onkeydown="if(event.key==='Enter')CP.mk.novaT(this,'${campo}','${esc(valor)}')">`;

function todasTarefas() {
  if (!largo() && TV.vista === 'agenda') TV.agModo = 'lista';
  const ts = tarefasVisiveis(), hj = hoje(), em7 = somaDias(hj, 7);
  const abertas = ts.filter(t => t.status !== 'feito');
  const atras = abertas.filter(t => t.prazo && t.prazo < hj).length;
  const semana = abertas.filter(t => t.prazo && t.prazo >= hj && t.prazo <= em7).length;
  const fazendo = abertas.filter(t => t.status === 'fazendo').length;
  const feitas7 = ts.filter(t => t.status === 'feito' && t.concluida_em && t.concluida_em.slice(0, 10) >= somaDias(hj, -7)).length;
  const porPessoa = D.equipe.map(p => ({ nome: p.nome, n: abertas.filter(t => t.responsavel === p.nome).length })).filter(x => x.n);
  const VISTAS = [['quadro', 'layout-kanban', 'Quadro'], ['agenda', 'calendar-week', 'Agenda'], ['pessoa', 'users', 'Por pessoa']];
  const acoesComT = acoesMkt().filter(a => D.tarefas.some(t => t.acao_id === a.id));
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Tarefas</div>
      <div class="seg">${VISTAS.map(([k, i, l]) => `<button class="${TV.vista === k ? 'on' : ''}" onclick="CP.mk.tVista('${k}')"><i class="ti ti-${i}"></i> ${l}</button>`).join('')}</div></div>
    <div class="tk-nums mk-sec">
      <div class="tk-num ${atras ? 'alerta' : ''}" onclick="CP.mk.tVista('quadro')"><b>${atras}</b><span>atrasada${atras === 1 ? '' : 's'}</span></div>
      <div class="tk-num"><b>${semana}</b><span>vencem em 7 dias</span></div>
      <div class="tk-num"><b>${fazendo}</b><span>em andamento</span></div>
      <div class="tk-num ok"><b>${feitas7}</b><span>feitas nos últimos 7 dias</span></div>
      ${porPessoa.map(p => `<div class="tk-num pessoa" onclick="CP.mk.tResp('${esc(p.nome)}')"><span class="pc-av">${esc(iniciais(p.nome))}</span><b>${p.n}</b><span>com ${esc(p.nome.split(' ')[0])}</span></div>`).join('')}
    </div>
    <div class="mk-filtros"><div class="mk-filtro-sel">
      <select onchange="CP.mk.tAcao(this.value)"><option value="">Todas as ações</option><option value="-" ${TV.fAcao === '-' ? 'selected' : ''}>Sem ação</option>${acoesComT.map(a => `<option value="${a.id}" ${TV.fAcao === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select>
      <select onchange="CP.mk.tResp(this.value)"><option value="">Todas as pessoas</option>${D.equipe.map(p => `<option value="${esc(p.nome)}" ${TV.fResp === p.nome ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}<option value="-" ${TV.fResp === '-' ? 'selected' : ''}>Sem responsável</option></select>
      <label class="mk-check"><input type="checkbox" ${TV.soMinhas ? 'checked' : ''} onchange="CP.mk.tMinhas()"> Só as minhas</label>
      ${TV.fAcao || TV.fResp || TV.soMinhas ? `<button class="btn-link" onclick="CP.mk.tLimpar()">Limpar filtros</button>` : ''}
    </div></div>
    <div id="tk-corpo"></div>
    <div class="is mk-legenda mk-sec">Arraste os cartões para mudar ${TV.vista === 'quadro' ? 'a situação' : TV.vista === 'agenda' ? 'o prazo' : 'a responsável'}. Clique na linha "+ observação" para escrever direto no cartão (Enter salva, Shift+Enter quebra linha). Vermelho = atrasada · amarelo = vence em até 3 dias.</div>`;
  ({ quadro: tkQuadro, agenda: tkAgenda, pessoa: tkPessoa })[TV.vista](ts);
  // mantém o contador do menu em dia
  const bt = document.querySelector('.mk-menu[onclick*="\'tarefas\'"]');
  if (bt) {
    const n = D.tarefas.filter(t => t.status !== 'feito' && t.prazo && t.prazo < hoje() && tarefaOk(t)).length;
    bt.querySelector('em')?.remove();
    if (n) bt.insertAdjacentHTML('beforeend', `<em class="alerta">${n} atrasada${n > 1 ? 's' : ''}</em>`);
  }
}
mk.tVista = v => { TV.vista = v; lsSet('cp-tar-vista', v); todasTarefas(); };
mk.tAcao = v => { TV.fAcao = v; todasTarefas(); };
mk.tResp = v => { TV.fResp = v; TV.soMinhas = false; todasTarefas(); };
mk.tMinhas = () => { TV.soMinhas = !TV.soMinhas; if (TV.soMinhas) TV.fResp = ''; todasTarefas(); };
mk.tLimpar = () => { TV.fAcao = ''; TV.fResp = ''; TV.soMinhas = false; todasTarefas(); };

function tkQuadro(ts) {
  const lim = somaDias(hoje(), -30);
  $('tk-corpo').innerHTML = `<div class="mk-kanban tk-kanban" style="--cols:3">${STATUS_TAREFA.map(([st, l]) => {
    let col = ts.filter(t => t.status === st);
    if (st === 'feito') col = col.filter(t => !t.concluida_em || t.concluida_em.slice(0, 10) >= lim).sort((a, b) => (b.concluida_em || '') < (a.concluida_em || '') ? -1 : 1);
    else col.sort(ordemT);
    return `<div class="mk-col tk-st-${st}" ${alvoT('status', st)}>
      <div class="mk-col-cab"><i></i><b>${l}</b><span>${col.length}</span></div>
      ${st !== 'feito' ? novaT('status', st) : '<div class="is" style="margin:-2px 0 4px">Últimos 30 dias</div>'}
      ${col.map(t => cartaoT(t)).join('') || '<div class="mk-vazio">Arraste uma tarefa para cá</div>'}
    </div>`;
  }).join('')}</div>`;
}

function tkAgenda(ts) {
  const hj = hoje();
  const semPrazo = ts.filter(t => !t.prazo && t.status !== 'feito');
  const seg = `<div class="seg">${[['semana', 'Semana'], ['mes', 'Mês']].map(([k, l]) => `<button class="${TV.agModo === k ? 'on' : ''}" onclick="CP.mk.tAg('${k}')">${l}</button>`).join('')}</div>`;
  let corpo;
  if (TV.agModo === 'mes') {
    const m = TV.agMes, ini = m + '-01', fim = fimMes(m);
    const y = Number(m.slice(0, 4)), mm = Number(m.slice(5, 7));
    const primeiro = new Date(y, mm - 1, 1).getDay(), dias = new Date(y, mm, 0).getDate();
    const cel = Array(primeiro).fill(null).concat(Array.from({ length: dias }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`));
    while (cel.length % 7) cel.push(null);
    corpo = `<div class="mk-topo" style="padding:0 0 8px"><div class="mk-nav-per"><button class="iconbtn" onclick="CP.mk.tPer(-1)"><i class="ti ti-chevron-left"></i></button><b class="mk-per-tit cap">${mesNome(m)}</b><button class="iconbtn" onclick="CP.mk.tPer(1)"><i class="ti ti-chevron-right"></i></button></div>${seg}</div>
      <div class="mk-mes"><div class="mk-mes-cab">${DIAS.map(d => `<div>${d}</div>`).join('')}</div>
      ${Array.from({ length: cel.length / 7 }, (_, w) => `<div class="mk-mes-linha">${cel.slice(w * 7, w * 7 + 7).map(d => d ? `<div class="mk-dia${d === hj ? ' hoje' : ''}${d < hj ? ' passado' : ''}" ${alvoT('prazo', d)}>
          <div class="mk-dia-num"><span>${Number(d.slice(8))}</span></div>
          ${ts.filter(t => t.prazo === d).sort(ordemT).map(t => cartaoT(t, true)).join('')}</div>` : '<div class="mk-dia fora"></div>').join('')}</div>`).join('')}</div>`;
  } else {
    const dias = Array.from({ length: 7 }, (_, i) => somaDias(TV.agSemana, i));
    corpo = `<div class="mk-topo" style="padding:0 0 8px"><div class="mk-nav-per"><button class="iconbtn" onclick="CP.mk.tPer(-1)"><i class="ti ti-chevron-left"></i></button><b class="mk-per-tit">${dataBR(dias[0]).slice(0, 5)} a ${dataBR(dias[6])}</b><button class="iconbtn" onclick="CP.mk.tPer(1)"><i class="ti ti-chevron-right"></i></button><button class="btn-link" onclick="CP.mk.tHoje()">Hoje</button></div>${seg}</div>
      <div class="mk-semana">${dias.map(d => `<div class="mk-sdia${d === hj ? ' hoje' : ''}${d < hj ? ' passado' : ''}" ${alvoT('prazo', d)}>
        <div class="mk-sdia-cab"><span>${diaSemana(d)}</span><b>${Number(d.slice(8))}</b></div>
        ${novaT('prazo', d, '+ tarefa')}
        ${ts.filter(t => t.prazo === d).sort(ordemT).map(t => cartaoT(t, true)).join('') || ''}</div>`).join('')}</div>`;
  }
  const atrasadasAntes = ts.filter(t => t.status !== 'feito' && t.prazo && t.prazo < (TV.agModo === 'mes' ? TV.agMes + '-01' : TV.agSemana));
  $('tk-corpo').innerHTML = `<div class="mk-cal-area">
    <div class="mk-cal-principal">${corpo}</div>
    <div class="mk-semdata" ${alvoT('prazo', '')}>
      ${atrasadasAntes.length ? `<div class="mk-semdata-cab" style="color:var(--c5)"><b>Atrasadas de antes</b><span>${atrasadasAntes.length}</span></div>${atrasadasAntes.sort(ordemT).map(t => cartaoT(t)).join('')}<div style="height:12px"></div>` : ''}
      <div class="mk-semdata-cab"><b>Sem prazo</b><span>${semPrazo.length}</span></div>
      <div class="is" style="margin:0 0 8px">Arraste para um dia para dar prazo; arraste para cá para tirar o prazo.</div>
      ${novaT('prazo', '')}
      ${semPrazo.map(t => cartaoT(t)).join('') || '<div class="mk-vazio">Nenhuma tarefa sem prazo.</div>'}
    </div></div>`;
}
mk.tAg = m => { TV.agModo = m; if (m === 'semana') TV.agSemana = TV.agMes === hoje().slice(0, 7) ? inicioSemana(hoje()) : inicioSemana(TV.agMes + '-01'); else TV.agMes = somaDias(TV.agSemana, 3).slice(0, 7); todasTarefas(); };
mk.tPer = n => { if (TV.agModo === 'mes') TV.agMes = somaMes(TV.agMes, n); else TV.agSemana = somaDias(TV.agSemana, 7 * n); todasTarefas(); };
mk.tHoje = () => { TV.agSemana = inicioSemana(hoje()); TV.agMes = hoje().slice(0, 7); todasTarefas(); };

function tkPessoa(ts) {
  const abertas = ts.filter(t => t.status !== 'feito');
  const pessoas = [...D.equipe.map(p => p.nome)];
  abertas.forEach(t => { if (t.responsavel && !pessoas.includes(t.responsavel)) pessoas.push(t.responsavel); });
  const cols = [...pessoas.map(n => ({ v: n, l: n })), { v: '', l: 'Sem responsável' }];
  $('tk-corpo').innerHTML = `<div class="mk-kanban tk-kanban" style="--cols:${cols.length}">${cols.map(c => {
    const l = abertas.filter(t => (t.responsavel || '') === c.v).sort(ordemT);
    const atr = l.filter(t => t.prazo && t.prazo < hoje()).length;
    return `<div class="mk-col tk-pessoa" ${alvoT('responsavel', c.v)}>
      <div class="mk-col-cab">${c.v ? `<span class="pc-av tk-av">${esc(iniciais(c.v))}</span>` : '<i></i>'}<b>${esc(c.l)}</b><span>${l.length}</span></div>
      ${atr ? `<div class="is" style="color:var(--c5);margin:-2px 0 4px">${atr} atrasada${atr > 1 ? 's' : ''}</div>` : ''}
      ${novaT('responsavel', c.v)}
      ${l.map(t => cartaoT(t)).join('') || '<div class="mk-vazio">Nenhuma tarefa em aberto</div>'}
    </div>`;
  }).join('')}</div>`;
}

/* ============ posts da ação ============ */
function acaoPosts(a) {
  const ps = D.posts.filter(p => p.acao_id === a.id);
  const g = {};
  ps.forEach(p => (g[p.data || ''] = g[p.data || ''] || []).push(p));
  const chaves = Object.keys(g).sort((x, y) => (x || '9') < (y || '9') ? -1 : 1);
  const lista = ps.length ? chaves.map(k => `<div class="is mk-lista-dia">${k ? diaSemana(k) + ' · ' + dataBR(k) : 'Sem data definida'}</div>${g[k].map(linhaPost).join('')}`).join('') : '<div class="empty">Nenhum post planejado.</div>';
  if (largo()) {
    elDe('posts').innerHTML = `<div class="card mk-card"><div class="card-title"><i class="ti ti-photo"></i> Posts <span class="right">
        <button class="btn-link" style="padding:0" onclick="CP.mk.verNoCalendario('${a.id}')">ver no calendário</button> · <button class="btn-link" style="padding:0" onclick="CP.mk.post(null,'${a.id}')">+ novo</button></span></div>
      <div class="mk-a-posts-lista">${lista}</div></div>`;
    return;
  }
  elDe('posts').innerHTML = `<div class="sec mk-sec" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.post(null,'${a.id}')"><i class="ti ti-plus"></i> Novo post</button>
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.verNoCalendario('${a.id}')"><i class="ti ti-calendar-month"></i> Ver só esta ação no calendário</button></div>
    <div class="card mk-card">${lista}</div>`;
}
mk.verNoCalendario = id => {
  MK.fAcoes = [id]; MK.acaoId = null; MK.aba = 'calendario'; lsSet('cp-mk-aba', 'calendario');
  const a = acao(id), prox = D.posts.filter(p => p.acao_id === id && p.data).map(p => p.data).sort()[0];
  if (a?.inicio || prox) { MK.mes = (a?.inicio || prox).slice(0, 7); MK.semana = inicioSemana(MK.mes + '-01'); }
  desenhar();
};

/* ============ editor do post: painel lateral no computador, janela no celular ============ */
const linkar = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--c1);word-break:break-all">$1</a>');
mk.post = (id, acaoId, data) => {
  if (id) { MK.postAberto = id; MK.novoPost = null; }
  else {
    MK.postAberto = 'novo';
    MK.novoPost = { acao_id: acaoId || MK.acaoId || acaoInicial(), canal: MK.fCanal || 'feed', status: 'ideia', data: data || null, pilar_id: MK.fPilar && MK.fPilar !== '-' ? MK.fPilar : null };
  }
  if (largo()) {
    const wrap = document.querySelector('.mk-wrap');
    if (wrap && !wrap.classList.contains('com-painel')) wrap.classList.add('com-painel');
    painelPost();
    redesenharCorpo();
    setTimeout(() => { if (!id) $('ep-titulo')?.focus(); }, 30);
  } else {
    abrirModal(formPost(id ? D.posts.find(x => x.id === id) : MK.novoPost, id, true));
    aplicarModo();
  }
};
function painelPost() {
  const id = MK.postAberto === 'novo' ? null : MK.postAberto;
  const p = id ? D.posts.find(x => x.id === id) : MK.novoPost;
  if (!p) { mk.fecharPost(); return; }
  $('mk-painel').innerHTML = formPost(p, id, false);
  aplicarModo();
}
mk.fecharPost = () => {
  MK.postAberto = null; MK.novoPost = null;
  if (largo()) { document.querySelector('.mk-wrap')?.classList.remove('com-painel'); if ($('mk-painel')) $('mk-painel').innerHTML = ''; redesenharCorpo(); }
  else fecharModal();
};
function formPost(p, id, modal) {
  const st = p.status;
  const cor = corAcao(p.acao_id);
  const refs = D.refs.filter(r => r.acao_id && r.acao_id === p.acao_id);
  const M = k => p[k] ?? '';
  return `<div class="mk-pform" style="--cor:${cor}">
    <h3><span>${id ? 'Post' : 'Novo post'}</span>
      <span class="seg ep-modo"><button class="${MK.previa || MK.hist ? '' : 'on'}" onclick="CP.mk.modo('e')">Editar</button><button class="${MK.previa ? 'on' : ''}" onclick="CP.mk.modo('p')"><i class="ti ti-device-mobile"></i> Prévia</button>${id ? `<button class="${MK.hist ? 'on' : ''}" onclick="CP.mk.modo('h')"><i class="ti ti-history"></i> Histórico</button>` : ''}</span>
      <button class="iconbtn x" onclick="CP.mk.fecharPost()" title="Fechar (Esc)"><i class="ti ti-x"></i></button></h3>
    ${id ? `<div class="ep-autoria">${p.criado_por ? `Criado por <b>${esc(p.criado_por)}</b>` : 'Criado antes do histórico'}${p.alterado_por && p.alterado_em ? ` · última alteração por <b>${esc(p.alterado_por)}</b> ${quando(p.alterado_em)}` : ''}
    <div id="ep-previa" class="ep-previa" style="display:none"></div>
    <div id="ep-hist" class="ep-hist" style="display:none"></div></div>` : ''}
    <div id="ep-edicao">
    ${D.modelos.length ? `<div class="field"><select id="ep-modelo" class="ep-modelo" onchange="CP.mk.usarModelo(this.value);this.value=''"><option value="">Começar a partir de um modelo…</option>${D.modelos.map(m => `<option value="${m.id}">${esc(m.nome)}${m.canal ? ' · ' + label(CANAIS_POST, m.canal) : ''}</option>`).join('')}</select></div>` : ''}
    <div class="field"><label>Título / ideia</label><input id="ep-titulo" value="${esc(p.titulo)}" onkeydown="if(event.key==='Enter')CP.mk.salvarPost('${id || ''}')"></div>
    <div class="field"><label>Ação</label><select id="ep-acao" onchange="this.closest('.mk-pform').style.setProperty('--cor', (CP.mk.corDe(this.value)))">${optSemAcao(p.acao_id)}${acoesMkt().map(a => `<option value="${a.id}" ${p.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="r2">
      <div class="field"><label>Data</label><input id="ep-data" type="date" value="${p.data || ''}"></div>
      <div class="field"><label>Horário</label><input id="ep-hora" type="time" value="${esc(p.hora)}"></div>
    </div>
    <div class="field"><label>Canal</label></div>
    <div class="chips" id="ep-canal">${CANAIS_POST.map(([v, l]) => `<button class="chip sm ${p.canal === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-canal',this)"><i class="ti ti-${ICONE_CANAL[v]}"></i> ${l}</button>`).join('')}</div>
    ${D.pilares.length ? `<div class="field"><label>Pilar</label></div>
    <div class="chips" id="ep-pilar"><button class="chip sm ${!pilar(p.pilar_id) ? 'on' : ''}" data-v="" onclick="CP.mk.escolher('ep-pilar',this)">Sem pilar</button>${pilaresAtivos().concat(pilar(p.pilar_id) && !pilar(p.pilar_id).ativo ? [pilar(p.pilar_id)] : []).map(x => `<button class="chip sm ${p.pilar_id === x.id ? 'on' : ''}" data-v="${x.id}" onclick="CP.mk.escolher('ep-pilar',this)"><span class="mk-pt" style="--cor:${x.cor}"></span>${esc(x.nome)}</button>`).join('')}</div>` : ''}
    <div class="field"><label>Situação</label></div>
    <div class="chips" id="ep-status">${STATUS_POST.map(([v, l]) => `<button class="chip sm ${st === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-status',this)">${l}</button>`).join('')}</div>
    <div class="field"><label>Imagens <span class="ep-dica">a primeira é a capa · arraste arquivos ou cole (Ctrl+V)</span></label></div>
    <div class="ep-imgs" id="ep-imgs" ondragover="CP.mk.sobreArq(event)" ondragleave="this.classList.remove('alvo')" ondrop="CP.mk.soltarArq(event)">${blocoImgs(id)}</div>
    <div class="field"><label>Roteiro</label><textarea id="ep-roteiro" style="min-height:${modal ? 110 : 170}px">${esc(p.roteiro)}</textarea></div>
    <div class="field"><label>Legenda <span id="ep-cont" style="float:right;font-weight:400">${(p.legenda || '').length}/2200</span></label><textarea id="ep-legenda" style="min-height:${modal ? 110 : 150}px" oninput="document.getElementById('ep-cont').textContent=this.value.length+'/2200'">${esc(p.legenda)}</textarea></div>
    <div class="field"><label>Chamada final (CTA)</label><input id="ep-cta" value="${esc(p.cta)}" placeholder="Ex.: Entre na lista VIP pelo link da bio"></div>
    ${p.ref_thumb ? `<div class="field"><label>Referência</label>
      <div class="ri-ref click" onclick="CP.mk.verRefPost('${id || ''}')">${img(p.ref_thumb)}<div><div class="is">Imagem que deu origem a esta ideia${p.ref_por ? `, adicionada por ${esc(p.ref_por)}` : ''}. Clique para ver grande.</div></div></div></div>` : ''}
    ${refs.length ? `<details class="ep-mural"><summary>Mural de referências da ação (${refs.length})</summary><div class="ep-mural-grade">${refs.map(r => r.tipo === 'imagem'
      ? `<a onclick="CP.mk.verRef('${r.id}')" title="${esc(r.nota || '')}">${img(r.thumb)}</a>`
      : `<a href="${esc(r.url)}" target="_blank" rel="noopener" class="ep-mural-link" title="${esc(r.url)}"><i class="ti ti-link"></i>${esc(r.titulo || dominio(r.url))}</a>`).join('')}</div></details>` : ''}
    <div class="field"><label>Links de referência (um por linha)</label><textarea id="ep-ref" placeholder="https://www.instagram.com/p/…">${esc(p.referencias)}</textarea>
      ${p.referencias ? `<div style="font-size:12px;margin-top:4px">${p.referencias.split('\n').filter(Boolean).map(linkar).join('<br>')}</div>` : ''}</div>
    <div class="field"><label>Link das fotos e vídeos</label><input id="ep-arq" value="${esc(p.arquivos_link)}" placeholder="Pasta do Drive">${p.arquivos_link ? `<div style="font-size:12px;margin-top:4px">${linkar(p.arquivos_link)}</div>` : ''}</div>
    <div class="field"><label>Link do post publicado</label><input id="ep-pub" value="${esc(p.publicado_link)}"></div>
    <div id="ep-metricas" class="ep-metricas" style="${st === 'publicado' ? '' : 'display:none'}">
      <div class="card-title" style="margin:6px 0 8px"><i class="ti ti-chart-bar"></i> Resultado do post <span class="right">${p.m_data ? 'anotado em ' + dataBR(p.m_data) : ''}</span></div>
      <div class="ep-met-grade">${METRICAS.map(([k, l]) => `<div class="field"><label>${l}</label><input id="em-${k}" inputmode="numeric" value="${M('m_' + k)}"></div>`).join('')}</div>
      <div class="hint" style="font-size:11px;color:var(--text3)">Copie do Instagram (Insights do post) uns dias depois de publicar. Vendas = quantas clientes disseram que vieram por este post.</div>
    </div>
    <div class="r2">
      <div class="field"><label>Responsável</label>${selResp('ep-resp', p.responsavel)}</div>
      <div class="field"><label>Observação</label><input id="ep-obs" value="${esc(p.obs)}"></div>
    </div>
    </div>
    <div class="mact mk-pform-acoes"><button class="btn-go" onclick="CP.mk.salvarPost('${id || ''}')">Salvar</button>
      ${id ? `<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><button class="btn-sec" onclick="CP.mk.duplicarPost('${id}')">Duplicar</button><button class="btn-sec" onclick="CP.mk.salvarModelo()">Virar modelo</button><button class="btn-danger" onclick="CP.mk.apagarPost('${id}')">Excluir</button></div>` : `<button class="btn-link" onclick="CP.mk.salvarModelo()">Salvar como modelo</button>`}</div>
  </div>`;
}
const METRICAS = [['alcance', 'Alcance'], ['curtidas', 'Curtidas'], ['comentarios', 'Comentários'], ['salvamentos', 'Salvamentos'], ['compartilhamentos', 'Compartilh.'], ['mensagens', 'Mensagens'], ['vendas', 'Vendas']];
const dominio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
const idAberto = () => (MK.postAberto && MK.postAberto !== 'novo' ? MK.postAberto : null);

// ----- imagens do post
function blocoImgs(id) {
  const l = id ? imgsDe(id) : [];
  return `${l.map((x, i) => `<div class="ep-img">${img(x.thumb)}${i === 0 ? '<span class="ep-capa">capa</span>' : ''}
      <div class="ep-img-acoes">${i > 0 ? `<button onclick="CP.mk.moverImg('${x.id}',-1)" title="Mover para a esquerda">‹</button>` : '<span></span>'}<button onclick="CP.mk.tirarImg('${x.id}')" title="Tirar imagem">×</button>${i < l.length - 1 ? `<button onclick="CP.mk.moverImg('${x.id}',1)" title="Mover para a direita">›</button>` : '<span></span>'}</div></div>`).join('')}
    <label class="ep-add" id="ep-add"><input type="file" accept="image/*" multiple hidden onchange="CP.mk.addImgs(this.files)"><i class="ti ti-photo-plus"></i><span>Adicionar</span></label>`;
}
const redesenharImgs = () => { const id = idAberto(); if ($('ep-imgs')) $('ep-imgs').innerHTML = blocoImgs(id); redesenharCorpo(); aplicarModo(); };
mk.sobreArq = e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.currentTarget.classList.add('alvo'); };
mk.soltarArq = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.currentTarget.classList.remove('alvo'); mk.addImgs(e.dataTransfer.files); };
mk.addImgs = async files => {
  files = [...files].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  let id = idAberto();
  if (!id) { id = await gravarPost(''); if (!id) return; }
  const add = $('ep-add');
  if (add) add.innerHTML = '<span>Enviando…</span>';
  let ordem = imgsDe(id).length, ok = 0;
  for (const f of files) {
    try {
      const r = await enviarImagem(f, `posts/${id}`);
      D.imgs.push(await q(sb.from('post_imagens').insert({ post_id: id, path: r.path, thumb: r.thumb, ordem: ordem++ }).select().single()));
      ok++;
    } catch (e) { toast(`Não foi possível enviar ${f.name}`, true); }
  }
  if (ok) toast(ok === 1 ? 'Imagem adicionada' : `${ok} imagens adicionadas`);
  redesenharImgs();
};
mk.tirarImg = async imgId => {
  if (!confirm('Tirar esta imagem do post?')) return;
  const x = D.imgs.find(i => i.id === imgId);
  await q(sb.from('post_imagens').delete().eq('id', imgId));
  await apagarArquivos([x.path, x.thumb]);
  D.imgs = D.imgs.filter(i => i.id !== imgId);
  const resto = imgsDe(x.post_id);
  await Promise.all(resto.map((r, i) => r.ordem === i ? null : (r.ordem = i, sb.from('post_imagens').update({ ordem: i }).eq('id', r.id))));
  redesenharImgs();
};
mk.moverImg = async (imgId, d) => {
  const x = D.imgs.find(i => i.id === imgId);
  const l = imgsDe(x.post_id), i = l.indexOf(x), j = i + d;
  if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  l.forEach((r, k) => { r.ordem = k; });
  redesenharImgs();
  await Promise.all([sb.from('post_imagens').update({ ordem: l[i].ordem }).eq('id', l[i].id), sb.from('post_imagens').update({ ordem: l[j].ordem }).eq('id', l[j].id)]);
};
// colar imagem (Ctrl+V) com o post aberto, ou no mural de referências
document.addEventListener('paste', e => {
  if (S.tela !== 'marketing' || !$('mk-corpo')) return;
  const arqs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
  const noCampo = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
  if (MK.postAberto && $('ep-imgs') && arqs.length) { e.preventDefault(); mk.addImgs(arqs); return; }
  if (MK.aba === 'referencias' && !MK.acaoId && !MK.postAberto && !$('modal').classList.contains('on')) {
    if (arqs.length) { e.preventDefault(); mk.refArquivos(arqs); return; }
    const txt = e.clipboardData?.getData('text') || '';
    if (!noCampo && /^https?:\/\//.test(txt.trim())) { e.preventDefault(); mk.refLink(txt.trim()); }
  }
});

// ----- prévia no formato do Instagram / WhatsApp
mk.modo = m => {
  if (m === 'h' && !idAberto()) m = 'e';
  MK.previa = m === 'p'; MK.hist = m === 'h';
  document.querySelectorAll('.ep-modo button').forEach((b, i) => b.classList.toggle('on', i === ({ e: 0, p: 1, h: 2 })[m]));
  aplicarModo();
};
function aplicarModo() {
  if (!$('ep-edicao')) return;
  if (MK.previa) return mostrarPrevia();
  if (MK.hist && idAberto()) return mostrarHistorico();
  $('ep-previa').style.display = 'none'; $('ep-hist').style.display = 'none'; $('ep-edicao').style.display = '';
}
// quando: "hoje 16:40", "ontem 09:12", "19/12 16:40"
function quando(ts) {
  const d = new Date(ts), dia = d.toLocaleDateString('sv-SE'), hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return dia === hoje() ? `hoje ${hora}` : dia === somaDias(hoje(), -1) ? `ontem ${hora}` : `${dataBR(dia).slice(0, 5)} ${hora}`;
}
const CAMPO_NOME = { titulo: 'Título', acao_id: 'Ação', data: 'Data', hora: 'Horário', canal: 'Canal', status: 'Situação', pilar_id: 'Pilar', roteiro: 'Roteiro', legenda: 'Legenda', cta: 'CTA',
  referencias: 'Links de referência', arquivos_link: 'Link das fotos', publicado_link: 'Link publicado', responsavel: 'Responsável', obs: 'Observação', ref_path: 'Imagem de referência', ref_thumb: null, ref_por: null, referencia_id: null,
  m_alcance: 'Alcance', m_curtidas: 'Curtidas', m_comentarios: 'Comentários', m_salvamentos: 'Salvamentos', m_compartilhamentos: 'Compartilhamentos', m_mensagens: 'Mensagens', m_vendas: 'Vendas', m_data: null };
function valorLegivel(k, v) {
  if (v == null || v === '') return '—';
  if (k === 'status') return label(STATUS_POST, v);
  if (k === 'canal') return label(CANAIS_POST, v);
  if (k === 'acao_id') return acao(v)?.nome || 'ação excluída';
  if (k === 'pilar_id') return pilar(v)?.nome || 'pilar excluído';
  if (k === 'data') return dataBR(v);
  if (k === 'ref_path') return 'imagem';
  return String(v);
}
async function mostrarHistorico() {
  const id = idAberto(), el = $('ep-hist');
  if (!el) return;
  $('ep-previa').style.display = 'none'; $('ep-edicao').style.display = 'none'; el.style.display = '';
  el.innerHTML = '<div class="loading" style="padding:16px">Carregando…</div>';
  const l = await q(sb.from('historico').select('*').eq('post_id', id).order('em', { ascending: false }).limit(300));
  if (idAberto() !== id || !$('ep-hist')) return;
  const p = D.posts.find(x => x.id === id);
  el.innerHTML = (p?.ref_por ? `<div class="hs-item"><div class="hs-cab"><b>${esc(p.ref_por)}</b> adicionou a referência que deu origem a esta ideia</div></div>` : '') +
    (l.map(h => {
      const campos = Object.entries(h.campos || {}).filter(([k]) => CAMPO_NOME[k] !== null);
      const curtos = campos.filter(([k]) => !['roteiro', 'legenda', 'obs', 'referencias'].includes(k));
      const longos = campos.filter(([k]) => ['roteiro', 'legenda', 'obs', 'referencias'].includes(k));
      return `<div class="hs-item">
        <div class="hs-cab"><span class="hs-av">${esc(iniciais(h.autor_nome))}</span><div><b>${esc(h.autor_nome || h.autor_email || 'alguém')}</b> ${esc(h.evento)}${campos.length ? ' ' + campos.map(([k]) => CAMPO_NOME[k] || k).join(', ') : ''}<div class="is">${quando(h.em)}</div></div></div>
        ${curtos.map(([k, [a, b]]) => `<div class="hs-mud"><span>${CAMPO_NOME[k] || k}:</span> <s>${esc(valorLegivel(k, a))}</s> → <b>${esc(valorLegivel(k, b))}</b></div>`).join('')}
        ${longos.map(([k, [a, b]]) => `<details class="hs-det"><summary>Ver ${(CAMPO_NOME[k] || k).toLowerCase()} antes e depois</summary><div class="hs-txt"><div><small>Antes</small>${esc(a || '—')}</div><div><small>Depois</small>${esc(b || '—')}</div></div></details>`).join('')}
      </div>`;
    }).join('') || '<div class="mk-vazio">Nenhuma alteração registrada ainda. O histórico começou em 19/12/2026.</div>');
}
// responsável = alguém da equipe do marketing (mantém um nome antigo digitado à mão)
function selResp(elId, atual) {
  const nomes = D.equipe.map(x => x.nome);
  if (atual && !nomes.includes(atual)) nomes.push(atual);
  return `<select id="${elId}"><option value="">Ninguém</option>${nomes.map(n => `<option value="${esc(n)}" ${n === atual ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}
const iniciais = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
function mostrarPrevia() {
  if (!$('ep-previa')) return;
  const p = { ...(idAberto() ? D.posts.find(x => x.id === idAberto()) : MK.novoPost), ...lerPost() };
  $('ep-previa').innerHTML = previaPost(p, imgsDe(idAberto()));
  $('ep-previa').style.display = ''; $('ep-edicao').style.display = 'none'; if ($('ep-hist')) $('ep-hist').style.display = 'none';
}
function previaPost(p, imgs) {
  const fotos = imgs.length ? imgs : [null];
  const quadro = (x, cls) => x ? img(x.path, cls) : `<div class="${cls} ig-sem"><i class="ti ti-photo"></i><span>${esc(p.titulo || 'Sem imagem')}</span></div>`;
  const leg = esc(p.legenda || '');
  const longa = (p.legenda || '').length > 125;
  const legCurta = longa ? `<span class="ig-curta">${esc(p.legenda.slice(0, 125)).replace(/\n/g, '<br>')}… <span class="ig-mais" onclick="this.closest('.ig-legs').classList.add('aberta')">mais</span></span><span class="ig-toda">${leg.replace(/\n/g, '<br>')}</span>` : leg.replace(/\n/g, '<br>');
  const cab = `<div class="ig-cab"><span class="ig-av">CP</span><b>casapenna</b><i class="ti ti-dots"></i></div>`;
  let corpo;
  if (p.canal === 'stories') {
    corpo = `<div class="ig-tela ig-916">${quadro(fotos[0], 'ig-foto')}<div class="ig-barras">${fotos.map(() => '<i></i>').join('')}</div><div class="ig-st-cab"><span class="ig-av">CP</span> casapenna <small>agora</small></div></div>`;
  } else if (p.canal === 'reels') {
    corpo = `<div class="ig-tela ig-916">${quadro(fotos[0], 'ig-foto')}<div class="ig-reel-leg"><b><span class="ig-av">CP</span> casapenna</b><div class="ig-legs">${legCurta}</div></div><div class="ig-reel-acoes"><i class="ti ti-heart"></i><i class="ti ti-message-circle"></i><i class="ti ti-send"></i></div></div>`;
  } else if (p.canal === 'whatsapp') {
    corpo = `<div class="ig-wpp">${fotos[0] ? `<div class="ig-wpp-bal">${quadro(fotos[0], 'ig-wpp-foto')}<div>${leg.replace(/\n/g, '<br>')}</div><small>${esc(p.hora || '10:00')} ✓✓</small></div>` : `<div class="ig-wpp-bal"><div>${leg.replace(/\n/g, '<br>') || esc(p.titulo)}</div><small>${esc(p.hora || '10:00')} ✓✓</small></div>`}</div>`;
  } else {
    const car = fotos.length > 1;
    corpo = `<div class="ig-post">${cab}
      <div class="ig-car" data-i="0"><div class="ig-trilho">${fotos.map(x => quadro(x, 'ig-foto ig-45')).join('')}</div>
        ${car ? `<button class="ig-seta e" onclick="CP.mk.car(this,-1)">‹</button><button class="ig-seta d" onclick="CP.mk.car(this,1)">›</button><span class="ig-n">1/${fotos.length}</span>` : ''}</div>
      <div class="ig-acoes"><i class="ti ti-heart"></i><i class="ti ti-message-circle"></i><i class="ti ti-send"></i>${car ? `<span class="ig-pontos">${fotos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</span>` : ''}<i class="ti ti-bookmark" style="margin-left:auto"></i></div>
      <div class="ig-leg ig-legs"><b>casapenna</b> ${legCurta || '<span style="color:#999">sem legenda</span>'}</div>
      <div class="ig-data">${p.data ? dataBR(p.data) : 'sem data'}</div></div>`;
  }
  return `<div class="ig-fone">${corpo}</div>
    <div class="is" style="text-align:center;margin-top:8px">${label(CANAIS_POST, p.canal)} · ${imgs.length} ${imgs.length === 1 ? 'imagem' : 'imagens'} · legenda com ${(p.legenda || '').length} caracteres${p.cta ? `<br>CTA: ${esc(p.cta)}` : ''}</div>`;
}
mk.car = (btn, d) => {
  const car = btn.closest('.ig-car'), n = car.querySelectorAll('.ig-trilho > *').length;
  const i = Math.max(0, Math.min(n - 1, Number(car.dataset.i) + d));
  car.dataset.i = i;
  car.querySelector('.ig-trilho').style.transform = `translateX(-${i * 100}%)`;
  car.querySelector('.ig-n').textContent = `${i + 1}/${n}`;
  car.parentElement.querySelectorAll('.ig-pontos i').forEach((x, k) => x.classList.toggle('on', k === i));
};

// ----- modelos de post
mk.usarModelo = mid => {
  const m = D.modelos.find(x => x.id === mid);
  if (!m) return;
  const campos = [['ep-titulo', m.titulo], ['ep-roteiro', m.roteiro], ['ep-legenda', m.legenda], ['ep-cta', m.cta]];
  const ocupados = campos.some(([el, v]) => v && $(el).value.trim());
  if (ocupados && !confirm('Alguns campos já estão preenchidos. Substituir pelo texto do modelo?')) return;
  campos.forEach(([el, v]) => { if (v) $(el).value = v; });
  $('ep-cont').textContent = $('ep-legenda').value.length + '/2200';
  if (m.canal) document.querySelector(`#ep-canal .chip[data-v="${m.canal}"]`)?.click();
  if (m.pilar_id) document.querySelector(`#ep-pilar .chip[data-v="${m.pilar_id}"]`)?.click();
  toast(`Modelo "${m.nome}" aplicado`);
};
mk.salvarModelo = async () => {
  const o = lerPost();
  const nome = prompt('Nome do modelo (ex.: Reels de peça nova)', o.titulo || '');
  if (!nome || !nome.trim()) return;
  D.modelos.push(await q(sb.from('post_modelos').insert({ nome: nome.trim(), canal: o.canal, pilar_id: o.pilar_id || null, titulo: o.titulo || null, roteiro: o.roteiro, legenda: o.legenda, cta: o.cta }).select().single()));
  D.modelos.sort((a, b) => a.nome.localeCompare(b.nome));
  toast('Modelo salvo');
};
mk.modelos = () => {
  abrirModal(`<h3>Modelos de post<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="info">Roteiros e legendas que se repetem. No post, use "Começar a partir de um modelo". Para criar, abra um post pronto e clique em "Virar modelo".</div>
    ${D.modelos.map(m => `<div class="item click" onclick="CP.mk.modelo('${m.id}')"><div class="im"><div class="in">${esc(m.nome)}</div>
      <div class="is">${m.canal ? label(CANAIS_POST, m.canal) : 'qualquer canal'}${pilar(m.pilar_id) ? ' · ' + esc(pilar(m.pilar_id).nome) : ''}</div></div></div>`).join('') || '<div class="empty">Nenhum modelo ainda.</div>'}`);
};
mk.modelo = mid => {
  const m = D.modelos.find(x => x.id === mid);
  abrirModal(`<h3>Modelo<button class="iconbtn x" onclick="CP.mk.modelos()"><i class="ti ti-arrow-left"></i></button></h3>
    <div class="field"><label>Nome</label><input id="md-nome" value="${esc(m.nome)}"></div>
    <div class="r2"><div class="field"><label>Canal</label><select id="md-canal"><option value="">Qualquer</option>${CANAIS_POST.map(([v, l]) => `<option value="${v}" ${m.canal === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Pilar</label><select id="md-pilar"><option value="">Nenhum</option>${D.pilares.map(x => `<option value="${x.id}" ${m.pilar_id === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div></div>
    <div class="field"><label>Título</label><input id="md-titulo" value="${esc(m.titulo)}"></div>
    <div class="field"><label>Roteiro</label><textarea id="md-roteiro" style="min-height:110px">${esc(m.roteiro)}</textarea></div>
    <div class="field"><label>Legenda</label><textarea id="md-legenda" style="min-height:110px">${esc(m.legenda)}</textarea></div>
    <div class="field"><label>CTA</label><input id="md-cta" value="${esc(m.cta)}"></div>
    <div class="mact"><button class="btn-go" onclick="CP.mk.salvarModeloEd('${mid}')">Salvar</button><button class="btn-danger" onclick="CP.mk.apagarModelo('${mid}')">Excluir modelo</button></div>`);
};
mk.salvarModeloEd = async mid => {
  const o = { nome: $('md-nome').value.trim(), canal: $('md-canal').value || null, pilar_id: $('md-pilar').value || null, titulo: $('md-titulo').value.trim() || null, roteiro: $('md-roteiro').value.trim() || null, legenda: $('md-legenda').value.trim() || null, cta: $('md-cta').value.trim() || null };
  if (!o.nome) return toast('Informe o nome', true);
  await q(sb.from('post_modelos').update(o).eq('id', mid));
  Object.assign(D.modelos.find(x => x.id === mid), o);
  toast('Modelo salvo'); mk.modelos();
};
mk.apagarModelo = async mid => {
  if (!confirm('Excluir este modelo?')) return;
  await q(sb.from('post_modelos').delete().eq('id', mid));
  D.modelos = D.modelos.filter(x => x.id !== mid);
  mk.modelos();
};

mk.corDe = id => corAcao(id);
mk.verRefPost = id => {
  const p = D.posts.find(x => x.id === id);
  if (!p?.ref_path) return;
  const volta = !largo();
  abrirModal(`<h3>Referência<button class="iconbtn x" onclick="${volta ? `CP.mk.post('${id}')` : 'CP.fecharModal()'}"><i class="ti ti-x"></i></button></h3><div class="mr-grande">${img(p.ref_path)}</div>`);
};
mk.escolher = (grupo, el) => {
  document.querySelectorAll(`#${grupo} .chip`).forEach(c => c.classList.remove('on')); el.classList.add('on');
  if (grupo === 'ep-status' && $('ep-metricas')) $('ep-metricas').style.display = el.dataset.v === 'publicado' ? '' : 'none';
};
const escolhido = g => document.querySelector(`#${g} .chip.on`)?.dataset.v;
const inteiro = el => { const v = ($(el)?.value || '').replace(/\D/g, ''); return v === '' ? null : parseInt(v, 10); };
function lerPost() {
  const o = {
    titulo: $('ep-titulo').value.trim(), acao_id: $('ep-acao').value || null, data: $('ep-data').value || null, hora: $('ep-hora').value || null,
    canal: escolhido('ep-canal') || 'feed', status: escolhido('ep-status') || 'ideia',
    ...(document.getElementById('ep-pilar') ? { pilar_id: escolhido('ep-pilar') || null } : {}),
    referencias: $('ep-ref').value.trim() || null, roteiro: $('ep-roteiro').value.trim() || null, legenda: $('ep-legenda').value.trim() || null,
    cta: $('ep-cta').value.trim() || null, arquivos_link: $('ep-arq').value.trim() || null, publicado_link: $('ep-pub').value.trim() || null,
    responsavel: $('ep-resp').value.trim() || null, obs: $('ep-obs').value.trim() || null,
  };
  if ($('em-alcance')) METRICAS.forEach(([k]) => { o['m_' + k] = inteiro('em-' + k); });
  return o;
}
function depoisDeSalvar(id) {
  ordenar();
  if (largo()) { MK.postAberto = id; MK.novoPost = null; redesenharTudo(); }
  else { MK.postAberto = null; fecharModal(); redesenharCorpo(); }
}
// redesenha menu (contadores), conteúdo e painel sem perder a rolagem
function redesenharTudo() {
  const sc = $('scroll').scrollTop;
  desenhar();
  $('scroll').scrollTop = sc;
  aplicarModo();
}
// grava o post do formulário e devolve o id (sem fechar nada)
async function gravarPost(id) {
  const o = lerPost();
  if (!o.titulo) { toast('Informe o título', true); return null; }
  const antes = id ? D.posts.find(x => x.id === id) : null;
  const temMet = METRICAS.some(([k]) => o['m_' + k] != null);
  const mudouMet = METRICAS.some(([k]) => (o['m_' + k] ?? null) !== (antes?.['m_' + k] ?? null));
  if ($('em-alcance')) o.m_data = temMet ? (mudouMet ? hoje() : antes?.m_data || hoje()) : null;
  if (id) { const n = await q(sb.from('posts').update(o).eq('id', id).select().single()); Object.assign(antes, n || o); return id; }
  const n = await q(sb.from('posts').insert(o).select().single());
  D.posts.push(n);
  MK.postAberto = n.id; MK.novoPost = null;
  if (largo()) { $('mk-painel') && (document.querySelector('#mk-painel h3 span').textContent = 'Post'); }
  return n.id;
}
mk.salvarPost = async id => {
  const nid = await gravarPost(id || idAberto() || '');
  if (!nid) return;
  toast('Post salvo');
  depoisDeSalvar(nid);
};
mk.duplicarPost = async id => {
  const o = lerPost();
  o.titulo = o.titulo + ' (cópia)'; o.status = 'ideia'; o.publicado_link = null;
  METRICAS.forEach(([k]) => { o['m_' + k] = null; }); o.m_data = null;
  const n = await q(sb.from('posts').insert(o).select().single());
  D.posts.push(n);
  toast('Post duplicado (sem as imagens)');
  if (largo()) depoisDeSalvar(n.id); else mk.post(n.id);
};
mk.apagarPost = async id => {
  const ims = imgsDe(id);
  const pr = D.posts.find(x => x.id === id);
  if (!confirm(`Excluir este post${ims.length ? ` e as ${ims.length} imagem(ns) dele` : ''}?`)) return;
  await q(sb.from('posts').delete().eq('id', id));
  await apagarArquivos([...ims.flatMap(x => [x.path, x.thumb]), pr?.ref_path, pr?.ref_thumb]);
  D.imgs = D.imgs.filter(x => x.post_id !== id);
  D.posts = D.posts.filter(x => x.id !== id);
  mk.fecharPost();
  if (largo()) redesenharTudo();
};

/* ============ orçamento e contratações ============ */
function acaoOrcamento(a) {
  const its = D.orc.filter(o => o.acao_id === a.id);
  const ativos = its.filter(o => o.status !== 'cancelado');
  const gasto = soma(D.gastos.filter(x => x.acao_id === a.id), 'valor');
  const forn = id => D.forn.find(f => f.id === id);
  elDe('orc').innerHTML = `${largo() ? '<div class="card mk-card"><div class="card-title"><i class="ti ti-coin"></i> Orçamento e contratações</div>' : ''}<div class="metrics mk-metrics">
      <div class="metric mp"><div class="ml">Previsto</div><div class="mv">${brl(soma(ativos, 'valor_previsto'))}</div></div>
      <div class="metric mb"><div class="ml">Contratado</div><div class="mv">${brl(soma(ativos.filter(o => o.status !== 'previsto'), 'valor_previsto'))}</div></div>
      <div class="metric mg"><div class="ml">Gasto real</div><div class="mv">${brl(gasto)}</div></div></div>
    <div class="sec mk-sec" style="margin-bottom:12px"><button class="btn-sec mk-btn-auto" onclick="CP.mk.orc(null)"><i class="ti ti-plus"></i> Novo item / contratação</button></div>
    <div class="card mk-card">${its.length ? its.map(o => `<div class="item click" onclick="CP.mk.orc('${o.id}')"><div class="im">
        <div class="in" style="white-space:normal">${esc(o.item)}</div>
        <div class="is">${o.fornecedor_id ? esc(forn(o.fornecedor_id)?.nome || '') + ' · ' : ''}<span class="badge ${{ previsto: 'bgr', contratado: 'bb', pago: 'bg', cancelado: 'br' }[o.status]}">${label(STATUS_ORC, o.status)}</span>${o.lancamento_id ? ' <span class="badge bp">no financeiro</span>' : ''}</div></div>
        <div class="iv">${brl(o.valor_previsto)}</div></div>`).join('') : '<div class="empty">Nenhum item de orçamento.</div>'}</div>
    <div class="is mk-sec" style="padding:0 20px">"Gasto real" soma as despesas do financeiro ligadas a esta ação.</div>${largo() ? '</div>' : ''}`;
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
  $('mk-corpo').innerHTML = `<div class="mk-topo"><div class="mk-per-tit">Fornecedores</div><button class="btn-sec mk-btn-auto" onclick="CP.mk.forn()"><i class="ti ti-plus"></i> Novo fornecedor</button></div>
    <div class="card mk-card">${D.forn.length ? D.forn.map(f => `<div class="item click" onclick="CP.mk.forn('${f.id}')"><div class="im"><div class="in">${esc(f.nome)}${f.ativo ? '' : ' <span class="badge bgr">inativo</span>'}</div>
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

/* ============ atalhos de teclado (só no Marketing) ============ */
document.addEventListener('keydown', e => {
  if (S.tela !== 'marketing' || !$('mk-corpo')) return;
  const emCampo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  if (e.key === 'Escape') {
    if ($('modal').classList.contains('on')) return;
    if (MK.postAberto) { e.preventDefault(); mk.fecharPost(); }
    return;
  }
  if (emCampo || $('modal').classList.contains('on')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); desfazer(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); mk.post(null); }
  else if (MK.aba === 'calendario' && !MK.acaoId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); mk.per(e.key === 'ArrowLeft' ? -1 : 1); }
});
