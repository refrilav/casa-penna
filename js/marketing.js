import { sb, TIPOS_ACAO } from './config.js?v=16';
import { $, esc, brl, num, r2, inputNum, hoje, dataBR, mesNome, somaMes, fimMes, fone, digitos, label, toast, q, abrirModal, fecharModal, sw } from './ui.js?v=16';
import { S, CP } from './state.js?v=16';

const mk = (CP.mk = {});
const ls = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch (e) { return padrao; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

const MK = {
  aba: ls('cp-mk-aba', 'calendario'),
  mes: hoje().slice(0, 7), semana: null,
  acaoId: null, acaoAba: 'geral',
  vista: ['mes', 'semana', 'canal', 'lista'].includes(ls('cp-cal-vista', 'mes')) ? ls('cp-cal-vista', 'mes') : 'mes',
  fAcoes: [], fCanal: '', fStatus: '',
  postAberto: null,          // id do post no painel lateral ('novo' para um post novo)
  novoPost: null,            // dados iniciais do post novo
};
const D = { tarefas: [], posts: [], orc: [], forn: [], gastos: [] };

const CANAIS_POST = [['feed', 'Feed'], ['reels', 'Reels'], ['carrossel', 'Carrossel'], ['stories', 'Stories'], ['whatsapp', 'WhatsApp'], ['presencial', 'Presencial'], ['outro', 'Outro']];
const STATUS_POST = [['ideia', 'Ideia'], ['roteiro', 'Roteiro'], ['producao', 'Produção'], ['agendado', 'Agendado'], ['publicado', 'Publicado']];
const STATUS_ACAO = [['planejada', 'Planejada'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída'], ['cancelada', 'Cancelada']];
const STATUS_TAREFA = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['feito', 'Feito']];
const STATUS_ORC = [['previsto', 'Previsto'], ['contratado', 'Contratado'], ['pago', 'Pago'], ['cancelado', 'Cancelado']];
const COR_POST = { ideia: 'bgr', roteiro: 'bb', producao: 'ba', agendado: 'bp', publicado: 'bg' };
const COR_ACAO = { planejada: 'bgr', em_andamento: 'bb', concluida: 'bg', cancelada: 'br' };
const ICONE_CANAL = { feed: 'photo', reels: 'movie', carrossel: 'layout-cards', stories: 'circle-dashed', whatsapp: 'brand-whatsapp', presencial: 'users', outro: 'dots' };
const PALETA = ['#8a2433', '#2f6f8f', '#c07a1c', '#4f7d3a', '#7a4fa0', '#c0504d', '#1f8a7a', '#a0612f', '#5a6fb0', '#b0487a', '#6b7d2a', '#8a6d3b'];
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const acoesMkt = () => S.acoes.filter(a => a.tipo !== 'negociacao');
const acao = id => S.acoes.find(a => a.id === id);
const corAcao = id => acao(id)?.cor || '#8a6d3b';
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

/* ============ estrutura: menu lateral, conteúdo e painel ============ */
const MENU = [['calendario', 'calendar-month', 'Calendário'], ['producao', 'layout-kanban', 'Produção'], ['acoes', 'speakerphone', 'Ações'], ['tarefas', 'checkbox', 'Tarefas'], ['fornecedores', 'address-book', 'Fornecedores']];

function desenhar() {
  const hj = hoje();
  const visiveis = D.posts.filter(p => acao(p.acao_id));
  const nAtras = visiveis.filter(atrasado).length;
  const nSemData = visiveis.filter(p => !p.data).length;
  const nHoje = visiveis.filter(p => p.data === hj).length;
  const tAtras = D.tarefas.filter(t => t.status !== 'feito' && t.prazo && t.prazo < hj && acao(t.acao_id)).length;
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
  else ({ acoes: listaAcoes, calendario, producao, tarefas: todasTarefas, fornecedores })[MK.aba]();
  if (MK.postAberto && largo()) painelPost();
}
mk.aba = a => { MK.aba = a; MK.acaoId = null; lsSet('cp-mk-aba', a); desenhar(); $('scroll').scrollTop = 0; };
// redesenha só o conteúdo central (mantém o painel)
function redesenharCorpo() {
  if (!$('mk-corpo')) return;
  if (MK.acaoId) paginaAcao();
  else ({ acoes: listaAcoes, calendario, producao, tarefas: todasTarefas, fornecedores })[MK.aba]();
}

/* ============ filtros (ação, canal, situação) ============ */
const filtrar = ps => ps.filter(p => acao(p.acao_id)
  && (!MK.fAcoes.length || MK.fAcoes.includes(p.acao_id))
  && (!MK.fCanal || p.canal === MK.fCanal)
  && (!MK.fStatus || p.status === MK.fStatus));

function barraFiltros(opcoes = {}) {
  const usadas = acoesMkt().filter(a => D.posts.some(p => p.acao_id === a.id));
  const algum = MK.fAcoes.length || MK.fCanal || MK.fStatus;
  return `<div class="mk-filtros">
    <div class="mk-filtro-acoes">${usadas.map(a => `<button class="mk-fa ${MK.fAcoes.includes(a.id) ? 'on' : ''} ${MK.fAcoes.length && !MK.fAcoes.includes(a.id) ? 'apagada' : ''}" style="--cor:${a.cor || '#8a6d3b'}" onclick="CP.mk.fAcao('${a.id}')" title="${esc(a.nome)}"><span class="pt"></span>${esc(a.nome)}</button>`).join('')}</div>
    <div class="mk-filtro-sel">
      <select onchange="CP.mk.fCanal(this.value)"><option value="">Todos os canais</option>${CANAIS_POST.map(([v, l]) => `<option value="${v}" ${MK.fCanal === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${opcoes.semStatus ? '' : `<select onchange="CP.mk.fStatus(this.value)"><option value="">Todas as situações</option>${STATUS_POST.map(([v, l]) => `<option value="${v}" ${MK.fStatus === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`}
      ${algum ? `<button class="btn-link" onclick="CP.mk.limparFiltros()">Limpar filtros</button>` : ''}
    </div>
  </div>`;
}
mk.fAcao = id => { MK.fAcoes = MK.fAcoes.includes(id) ? MK.fAcoes.filter(x => x !== id) : [...MK.fAcoes, id]; redesenharCorpo(); };
mk.fCanal = v => { MK.fCanal = v; redesenharCorpo(); };
mk.fStatus = v => { MK.fStatus = v; redesenharCorpo(); };
mk.limparFiltros = () => { MK.fAcoes = []; MK.fCanal = ''; MK.fStatus = ''; redesenharCorpo(); };

/* ============ cartão do post (calendário, semana, produção) ============ */
function cartao(p, tam = 'p') {
  const cor = corAcao(p.acao_id);
  const alerta = atrasado(p) ? 'atras' : pertoSemPronto(p) ? 'perto' : '';
  const sel = MK.postAberto === p.id ? ' sel' : '';
  return `<div class="pc pc-${tam} st-${p.status} ${alerta}${sel}" style="--cor:${cor}" draggable="true"
      ondragstart="CP.mk.arrastar(event,'${p.id}')" ondragend="CP.mk.fimArrastar()" onclick="event.stopPropagation();CP.mk.post('${p.id}')"
      title="${esc(p.titulo)} · ${esc(acao(p.acao_id)?.nome || '')} · ${label(STATUS_POST, p.status)}">
    <div class="pc-top"><i class="ti ti-${ICONE_CANAL[p.canal] || 'dots'}"></i>${p.hora ? `<span>${esc(p.hora)}</span>` : ''}<span class="pc-st">${label(STATUS_POST, p.status)}</span></div>
    <div class="pc-tit">${esc(p.titulo)}</div>
    ${tam !== 'p' ? `<div class="pc-acao">${esc(acao(p.acao_id)?.nome || '')}</div>` : ''}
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
    const n = await q(sb.from('posts').insert(o).select().single());
    D.posts.push(n);
    toast(`Post duplicado${campo === 'data' ? (novo ? ' para ' + dataBR(novo) : ' em sem data') : ''}`);
  } else {
    const antes = p[campo];
    p[campo] = novo;
    ordenar(); redesenharCorpo();
    const { error } = await sb.from('posts').update({ [campo]: novo }).eq('id', id);
    if (error) { p[campo] = antes; toast('Não foi possível mover o post', true); }
    else {
      ultimoMov = { id, campo, antes };
      toast(campo === 'data' ? (novo ? `Reagendado para ${diaSemana(novo)} ${dataBR(novo)} · Ctrl+Z desfaz` : 'Movido para sem data · Ctrl+Z desfaz') : `Agora em ${label(STATUS_POST, novo)} · Ctrl+Z desfaz`);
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
          </div>`;
        }).join('')}${largo() ? `<div class="mk-sem-n ${nSem < 3 ? 'pouco' : ''}" title="Posts nesta semana">${nSem}</div>` : ''}</div>`;
      }).join('')}
    </div>
    <div class="is mk-legenda">${STATUS_POST.map(([v, l]) => `<span class="mk-leg st-${v}"><i></i>${l}</span>`).join('')}
      <span class="mk-so-largo">· Arraste para mudar o dia · Ctrl + arrastar duplica · duplo clique no dia cria post</span></div>`;
}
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
        ${dias.map(d => `<div class="mk-canal-cel ${dt(d).getDay() % 6 === 0 ? 'fds' : ''}" ${alvo('data', d)}>${pc.filter(p => p.data === d).map(p => `<div class="pc-ponto st-${p.status}" style="--cor:${corAcao(p.acao_id)}" draggable="true" ondragstart="CP.mk.arrastar(event,'${p.id}')" ondragend="CP.mk.fimArrastar()" onclick="CP.mk.post('${p.id}')" title="${esc(p.titulo)} · ${esc(acao(p.acao_id)?.nome || '')} · ${label(STATUS_POST, p.status)}"></div>`).join('')}</div>`).join('')}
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
      <div class="is">${label(CANAIS_POST, p.canal)}${p.hora ? ' · ' + esc(p.hora) : ''} · ${esc(acao(p.acao_id)?.nome || '')}${atrasado(p) ? ' · <b style="color:var(--c5)">atrasado</b>' : ''}</div></div>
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
  const acaoId = MK.fAcoes[0] || acoesMkt().find(a => a.status === 'em_andamento')?.id || acoesMkt()[0]?.id;
  if (!acaoId) return toast('Cadastre uma ação primeiro', true);
  el.disabled = true;
  const n = await q(sb.from('posts').insert({ titulo, acao_id: acaoId, canal: MK.fCanal || 'feed', status: 'ideia', data: null }).select().single());
  D.posts.push(n);
  redesenharCorpo();
  toast(`Ideia guardada em ${acao(acaoId)?.nome}`);
  setTimeout(() => document.querySelector('.mk-ideia')?.focus(), 30);
};

/* ============ produção (quadro por situação) ============ */
function producao() {
  const ps = filtrar(D.posts);
  const ordemCol = l => [...l].sort((a, b) => (a.data || '9999') < (b.data || '9999') ? -1 : 1);
  const atras = ps.filter(atrasado).length, perto = ps.filter(pertoSemPronto).length;
  $('mk-corpo').innerHTML = `
    <div class="mk-topo"><div class="mk-per-tit">Produção dos posts</div>
      <div class="mk-resumo" style="margin:0">${atras ? `<span class="alerta"><b>${atras}</b> atrasado${atras > 1 ? 's' : ''}</span>` : ''}${perto ? `<span class="aviso"><b>${perto}</b> sai${perto > 1 ? 'em' : ''} em até 3 dias e ainda não está pronto</span>` : ''}</div></div>
    ${barraFiltros({ semStatus: true })}
    <div class="mk-kanban">${STATUS_POST.map(([st, l]) => {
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

/* ============ lista de ações ============ */
function listaAcoes() {
  const hj = hoje();
  const grupos = [['Em andamento', a => a.status === 'em_andamento'], ['Planejadas', a => a.status === 'planejada'], ['Concluídas e canceladas', a => ['concluida', 'cancelada'].includes(a.status)]];
  $('mk-corpo').innerHTML = `<div class="mk-topo"><div class="mk-per-tit">Ações de marketing</div>
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.editarAcao()"><i class="ti ti-plus"></i> Nova ação</button></div>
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
            ${prev ? `<span><i class="ti ti-coin"></i> ${brl(prev)}</span>` : ''}
          </div>
          ${t.length ? `<div class="prog" style="height:5px"><div class="pf" style="width:${tf / t.length * 100}%;background:var(--cor)"></div></div>` : ''}
          ${prox ? `<div class="is" style="margin-top:8px">Próximo post: ${diaSemana(prox.data)} ${dataBR(prox.data)} · ${esc(prox.titulo)}</div>` : ''}
        </div>`;
      }).join('')}</div>`;
    }).join('')}`;
}

/* ============ página da ação ============ */
mk.abrir = id => { MK.acaoId = id; MK.acaoAba = 'geral'; desenhar(); $('scroll').scrollTop = 0; };
mk.voltar = () => { MK.acaoId = null; desenhar(); };
mk.acaoAba = a => { MK.acaoAba = a; paginaAcao(); };

function paginaAcao() {
  const a = acao(MK.acaoId);
  if (!a) { MK.acaoId = null; return desenhar(); }
  const ABAS = [['geral', 'Visão geral'], ['tarefas', 'Tarefas'], ['posts', 'Posts'], ['orcamento', 'Orçamento']];
  $('mk-corpo').innerHTML = `
    <div class="mk-acao-topo" style="--cor:${a.cor || '#8a6d3b'}">
      <button class="iconbtn" onclick="CP.mk.voltar()" title="Voltar"><i class="ti ti-arrow-left"></i></button>
      <div style="flex:1;min-width:0"><div class="mk-acao-nome">${esc(a.nome)}</div>
      <div class="is">${label(TIPOS_ACAO, a.tipo)} · ${periodo(a)}</div></div>
      <button class="iconbtn" onclick="CP.mk.editarAcao('${a.id}')" title="Editar ação"><i class="ti ti-pencil"></i></button>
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
  $('mk-acao').innerHTML = `<div class="mk-acao-geral">
    <div class="card mk-card">
      <div class="card-title"><i class="ti ti-flag"></i> Plano</div>
      ${a.objetivo ? `<div class="is">Objetivo</div><div style="font-size:14px;margin-bottom:10px">${esc(a.objetivo)}</div>` : ''}
      ${a.publico ? `<div class="is">Público</div><div style="font-size:14px;margin-bottom:10px">${esc(a.publico)}</div>` : ''}
      ${a.mensagem ? `<div class="is">Mensagem central</div><div style="font-size:14px;margin-bottom:10px;font-style:italic">"${esc(a.mensagem)}"</div>` : ''}
      ${a.responsavel ? `<div class="is">Responsável: ${esc(a.responsavel)}</div>` : ''}
      ${!a.objetivo && !a.publico && !a.mensagem ? `<div class="empty" style="padding:6px">Clique no lápis para preencher objetivo, público e mensagem.</div>` : ''}
    </div>
    <div>
      <div class="card mk-card" id="mk-result"><div class="card-title"><i class="ti ti-chart-bar"></i> Resultados</div><div class="loading" style="padding:10px">Carregando…</div></div>
      <div class="card mk-card">
        <div class="card-title"><i class="ti ti-coin"></i> Orçamento</div>
        <div class="row"><span class="muted">Previsto</span><span>${brl(prev)}</span></div>
        <div class="row"><span class="muted">Gasto lançado no financeiro</span><span>${brl(gasto)}</span></div>
        ${prev ? `<div class="prog"><div class="pf" style="width:${Math.min(100, gasto / prev * 100)}%;background:${gasto > prev ? 'var(--c5)' : 'var(--c1)'}"></div></div>` : ''}
      </div>
    </div></div>`;
  const vendas = await q(sb.from('v_vendas').select('id,total,desconto_valor,cliente_id,cancelada').eq('acao_id', a.id).range(0, 9999));
  const ok = vendas.filter(v => !v.cancelada);
  let col = null;
  if (a.colecao) {
    const itens = await q(sb.from('venda_itens').select('qtd,preco_unit,venda_id,vendas!inner(cancelada)').eq('colecao', a.colecao).range(0, 9999));
    const ok2 = itens.filter(i => !i.vendas?.cancelada);
    col = { pecas: soma(ok2, 'qtd'), valor: ok2.reduce((s, i) => s + i.qtd * i.preco_unit, 0) };
  }
  const n = ok.length, meta = a.meta_vendas;
  if (!$('mk-result')) return;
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
      <div class="is">${mostrarAcao ? `<span class="mk-pt" style="--cor:${corAcao(t.acao_id)}"></span>${esc(acao(t.acao_id)?.nome || '')} · ` : ''}${t.prazo ? `<span style="${atr ? 'color:var(--c5);font-weight:600' : ''}">${atr ? 'atrasada · ' : ''}${dataBR(t.prazo)}</span>` : 'sem prazo'}${t.responsavel ? ' · ' + esc(t.responsavel) : ''}${t.status === 'fazendo' ? ' · <span class="badge bb">fazendo</span>' : ''}</div>
    </div></div>`;
}
function acaoTarefas(a) {
  const ts = D.tarefas.filter(t => t.acao_id === a.id);
  const abertas = ts.filter(t => t.status !== 'feito'), feitas = ts.filter(t => t.status === 'feito');
  $('mk-acao').innerHTML = `<div class="sec mk-sec" style="display:flex;gap:8px;margin-bottom:12px">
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
const redesenharTarefas = () => MK.acaoId ? acaoTarefas(acao(MK.acaoId)) : todasTarefas();
mk.tgTarefa = async id => {
  const t = D.tarefas.find(x => x.id === id);
  const st = t.status === 'feito' ? 'a_fazer' : 'feito';
  await q(sb.from('acao_tarefas').update({ status: st }).eq('id', id));
  t.status = st;
  redesenharTarefas();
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
  fecharModal(); redesenharTarefas();
};
mk.apagarTarefa = async id => {
  if (!confirm('Excluir esta tarefa?')) return;
  await q(sb.from('acao_tarefas').delete().eq('id', id));
  D.tarefas = D.tarefas.filter(x => x.id !== id);
  fecharModal(); redesenharTarefas();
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
  $('mk-corpo').innerHTML = `<div class="mk-topo"><div class="mk-per-tit">Tarefas em aberto</div></div>` + (grupos.length ? `<div class="mk-duas">${grupos.map(([g, l]) => `<div class="card mk-card"><div class="card-title" ${g === 'Atrasadas' ? 'style="color:var(--c5)"' : ''}>${g} (${l.length})</div>${l.map(t => linhaTarefa(t, true)).join('')}</div>`).join('')}</div>`
    : '<div class="card mk-card"><div class="empty">Nenhuma tarefa em aberto.</div></div>');
}

/* ============ posts da ação ============ */
function acaoPosts(a) {
  const ps = D.posts.filter(p => p.acao_id === a.id);
  const g = {};
  ps.forEach(p => (g[p.data || ''] = g[p.data || ''] || []).push(p));
  const chaves = Object.keys(g).sort((x, y) => (x || '9') < (y || '9') ? -1 : 1);
  $('mk-acao').innerHTML = `<div class="sec mk-sec" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.post(null,'${a.id}')"><i class="ti ti-plus"></i> Novo post</button>
      <button class="btn-sec mk-btn-auto" onclick="CP.mk.verNoCalendario('${a.id}')"><i class="ti ti-calendar-month"></i> Ver só esta ação no calendário</button></div>
    <div class="card mk-card">${ps.length ? chaves.map(k => `<div class="is mk-lista-dia">${k ? diaSemana(k) + ' · ' + dataBR(k) : 'Sem data definida'}</div>${g[k].map(linhaPost).join('')}`).join('') : '<div class="empty">Nenhum post planejado.</div>'}</div>`;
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
    MK.novoPost = { acao_id: acaoId || MK.acaoId || MK.fAcoes[0] || acoesMkt().find(a => a.status === 'em_andamento')?.id || acoesMkt()[0]?.id || '', canal: MK.fCanal || 'feed', status: 'ideia', data: data || null };
  }
  if (largo()) {
    const wrap = document.querySelector('.mk-wrap');
    if (wrap && !wrap.classList.contains('com-painel')) wrap.classList.add('com-painel');
    painelPost();
    redesenharCorpo();
    setTimeout(() => { if (!id) $('ep-titulo')?.focus(); }, 30);
  } else {
    abrirModal(formPost(id ? D.posts.find(x => x.id === id) : MK.novoPost, id, true));
  }
};
function painelPost() {
  const id = MK.postAberto === 'novo' ? null : MK.postAberto;
  const p = id ? D.posts.find(x => x.id === id) : MK.novoPost;
  if (!p) { mk.fecharPost(); return; }
  $('mk-painel').innerHTML = formPost(p, id, false);
}
mk.fecharPost = () => {
  MK.postAberto = null; MK.novoPost = null;
  if (largo()) { document.querySelector('.mk-wrap')?.classList.remove('com-painel'); if ($('mk-painel')) $('mk-painel').innerHTML = ''; redesenharCorpo(); }
  else fecharModal();
};
function formPost(p, id, modal) {
  const st = p.status;
  const cor = corAcao(p.acao_id);
  return `<div class="mk-pform" style="--cor:${cor}">
    <h3>${id ? 'Post' : 'Novo post'}<button class="iconbtn x" onclick="CP.mk.fecharPost()" title="Fechar (Esc)"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Título / ideia</label><input id="ep-titulo" value="${esc(p.titulo)}" onkeydown="if(event.key==='Enter')CP.mk.salvarPost('${id || ''}')"></div>
    <div class="field"><label>Ação</label><select id="ep-acao" onchange="this.closest('.mk-pform').style.setProperty('--cor', (CP.mk.corDe(this.value)))">${acoesMkt().map(a => `<option value="${a.id}" ${p.acao_id === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="r2">
      <div class="field"><label>Data</label><input id="ep-data" type="date" value="${p.data || ''}"></div>
      <div class="field"><label>Horário</label><input id="ep-hora" type="time" value="${esc(p.hora)}"></div>
    </div>
    <div class="field"><label>Canal</label></div>
    <div class="chips" id="ep-canal">${CANAIS_POST.map(([v, l]) => `<button class="chip sm ${p.canal === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-canal',this)"><i class="ti ti-${ICONE_CANAL[v]}"></i> ${l}</button>`).join('')}</div>
    <div class="field"><label>Situação</label></div>
    <div class="chips" id="ep-status">${STATUS_POST.map(([v, l]) => `<button class="chip sm ${st === v ? 'on' : ''}" data-v="${v}" onclick="CP.mk.escolher('ep-status',this)">${l}</button>`).join('')}</div>
    <div class="field"><label>Roteiro</label><textarea id="ep-roteiro" style="min-height:${modal ? 110 : 170}px">${esc(p.roteiro)}</textarea></div>
    <div class="field"><label>Legenda <span id="ep-cont" style="float:right;font-weight:400">${(p.legenda || '').length}/2200</span></label><textarea id="ep-legenda" style="min-height:${modal ? 110 : 150}px" oninput="document.getElementById('ep-cont').textContent=this.value.length+'/2200'">${esc(p.legenda)}</textarea></div>
    <div class="field"><label>Chamada final (CTA)</label><input id="ep-cta" value="${esc(p.cta)}" placeholder="Ex.: Entre na lista VIP pelo link da bio"></div>
    <div class="field"><label>Links de referência (um por linha)</label><textarea id="ep-ref" placeholder="https://www.instagram.com/p/…">${esc(p.referencias)}</textarea>
      ${p.referencias ? `<div style="font-size:12px;margin-top:4px">${p.referencias.split('\n').filter(Boolean).map(linkar).join('<br>')}</div>` : ''}</div>
    <div class="field"><label>Link das fotos e vídeos</label><input id="ep-arq" value="${esc(p.arquivos_link)}" placeholder="Pasta do Drive">${p.arquivos_link ? `<div style="font-size:12px;margin-top:4px">${linkar(p.arquivos_link)}</div>` : ''}</div>
    <div class="field"><label>Link do post publicado</label><input id="ep-pub" value="${esc(p.publicado_link)}"></div>
    <div class="r2">
      <div class="field"><label>Responsável</label><input id="ep-resp" value="${esc(p.responsavel)}"></div>
      <div class="field"><label>Observação</label><input id="ep-obs" value="${esc(p.obs)}"></div>
    </div>
    <div class="mact mk-pform-acoes"><button class="btn-go" onclick="CP.mk.salvarPost('${id || ''}')">Salvar</button>
      ${id ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn-sec" onclick="CP.mk.duplicarPost('${id}')">Duplicar</button><button class="btn-danger" onclick="CP.mk.apagarPost('${id}')">Excluir</button></div>` : ''}</div>
  </div>`;
}
mk.corDe = id => corAcao(id);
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
}
mk.salvarPost = async id => {
  const o = lerPost();
  if (!o.titulo) return toast('Informe o título', true);
  if (!o.acao_id) return toast('Escolha a ação', true);
  let novoId = id;
  if (id) { await q(sb.from('posts').update(o).eq('id', id)); Object.assign(D.posts.find(x => x.id === id), o); }
  else { const n = await q(sb.from('posts').insert(o).select().single()); D.posts.push(n); novoId = n.id; }
  toast('Post salvo');
  depoisDeSalvar(novoId);
};
mk.duplicarPost = async id => {
  const o = lerPost();
  o.titulo = o.titulo + ' (cópia)'; o.status = 'ideia'; o.publicado_link = null;
  const n = await q(sb.from('posts').insert(o).select().single());
  D.posts.push(n);
  toast('Post duplicado');
  if (largo()) depoisDeSalvar(n.id); else mk.post(n.id);
};
mk.apagarPost = async id => {
  if (!confirm('Excluir este post?')) return;
  await q(sb.from('posts').delete().eq('id', id));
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
  $('mk-acao').innerHTML = `<div class="metrics mk-metrics">
      <div class="metric mp"><div class="ml">Previsto</div><div class="mv">${brl(soma(ativos, 'valor_previsto'))}</div></div>
      <div class="metric mb"><div class="ml">Contratado</div><div class="mv">${brl(soma(ativos.filter(o => o.status !== 'previsto'), 'valor_previsto'))}</div></div>
      <div class="metric mg"><div class="ml">Gasto real</div><div class="mv">${brl(gasto)}</div></div></div>
    <div class="sec mk-sec" style="margin-bottom:12px"><button class="btn-sec mk-btn-auto" onclick="CP.mk.orc(null)"><i class="ti ti-plus"></i> Novo item / contratação</button></div>
    <div class="card mk-card">${its.length ? its.map(o => `<div class="item click" onclick="CP.mk.orc('${o.id}')"><div class="im">
        <div class="in" style="white-space:normal">${esc(o.item)}</div>
        <div class="is">${o.fornecedor_id ? esc(forn(o.fornecedor_id)?.nome || '') + ' · ' : ''}<span class="badge ${{ previsto: 'bgr', contratado: 'bb', pago: 'bg', cancelado: 'br' }[o.status]}">${label(STATUS_ORC, o.status)}</span>${o.lancamento_id ? ' <span class="badge bp">no financeiro</span>' : ''}</div></div>
        <div class="iv">${brl(o.valor_previsto)}</div></div>`).join('') : '<div class="empty">Nenhum item de orçamento.</div>'}</div>
    <div class="is mk-sec" style="padding:0 20px">"Gasto real" soma as despesas do financeiro ligadas a esta ação.</div>`;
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
