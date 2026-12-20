import { sb } from './config.js?v=31';
import { $, esc, hoje, toast, q, abrirModal, fecharModal } from './ui.js?v=31';
import { S, CP } from './state.js?v=31';

/* ============ Mercado: concorrência, SWOT e ideias de ações ============
   Tudo fica guardado por ano: no ano seguinte, copia o anterior e atualiza. */

const mm = (CP.mm = {});
const ls = (k, p) => { try { return localStorage.getItem(k) || p; } catch (e) { return p; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

// a temporada que importa: a partir de novembro já se planeja o ano seguinte
const anoPadrao = () => { const h = hoje(); return Number(h.slice(0, 4)) + (Number(h.slice(5, 7)) >= 11 ? 1 : 0); };
const MV = { ano: Number(ls('cp-merc-ano', anoPadrao())), sub: ls('cp-merc-sub', 'comparativo'), verDescartadas: false };
const MD = { conc: [], anal: [], swot: [], ideias: [], ok: false };

const CRITERIOS = [
  ['preco', 'Preço acessível'], ['colecao', 'Variedade da coleção'], ['acabamento', 'Acabamento'],
  ['atendimento', 'Atendimento'], ['instagram', 'Instagram'], ['acoes', 'Ações e promoções'],
];
const CAMPOS = [
  ['faixa_preco', 'Faixa de preço', 'Ex.: traje de R$ 650 a R$ 900'],
  ['canais', 'Canais de venda', 'Loja física, Instagram, site, feiras…'],
  ['colecao', 'Coleção e produto', 'Estilo, variedade, tecidos, diferenciais'],
  ['conteudo', 'Conteúdo no Instagram', 'O que postam, frequência, tom'],
  ['promocoes', 'Promoções e parcerias', 'Cupons, influenciadoras, ações de grupo…'],
  ['fortes', 'O que fazem bem', 'Pontos fortes'],
  ['fracos', 'Onde falham', 'Pontos fracos'],
  ['aprender', 'O que podemos aprender ou fazer diferente', 'Ideias para a Casa Penna'],
];
const SWOT = [
  ['forca', 'Forças', 'O que a Casa Penna faz bem', 'ti-arm-flex'],
  ['fraqueza', 'Fraquezas', 'Onde a Casa Penna precisa melhorar', 'ti-alert-triangle'],
  ['oportunidade', 'Oportunidades', 'O que o mercado oferece', 'ti-bulb'],
  ['ameaca', 'Ameaças', 'O que pode atrapalhar', 'ti-cloud-storm'],
];
const ST_IDEIA = [['ideia', 'Ideia'], ['planejada', 'Planejada'], ['feita', 'Feita']];
const PALETA = ['#8a2433', '#2f6f8f', '#c07a1c', '#4f7d3a', '#7a4fa0', '#c0504d', '#1f8a7a', '#a0612f', '#5a6fb0', '#b0487a'];

const conc = id => MD.conc.find(c => c.id === id);
const ativos = () => MD.conc.filter(c => c.ativo).sort((a, b) => (b.propria - a.propria) || a.ordem - b.ordem || a.nome.localeCompare(b.nome));
const analise = (cid, ano = MV.ano) => MD.anal.find(a => a.concorrente_id === cid && a.ano === ano);
const acao = id => S.acoes.find(a => a.id === id);
const media = an => { const v = CRITERIOS.map(([k]) => Number(an?.notas?.[k])).filter(n => n > 0); return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null; };
const fmtN = n => n == null ? '—' : n.toFixed(1).replace('.', ',');
const igLink = ig => { if (!ig) return ''; const u = ig.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, ''); return `<a href="https://instagram.com/${esc(u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">@${esc(u)}</a>`; };
const quem = () => S.membro?.nome || S.email || null;

async function carregar() {
  const [conc, anal, swot, ideias] = await Promise.all([
    q(sb.from('concorrentes').select('*').order('ordem').order('nome').range(0, 999)),
    q(sb.from('concorrente_analises').select('*').range(0, 9999)),
    q(sb.from('swot_itens').select('*').order('ordem').order('created_at').range(0, 9999)),
    q(sb.from('ideias_acao').select('*').order('created_at').range(0, 9999)),
  ]);
  Object.assign(MD, { conc, anal, swot, ideias, ok: true });
}

export async function telaMercado() {
  if (!MD.ok) { $('mk-corpo').innerHTML = '<div class="loading">Carregando…</div>'; await carregar(); }
  desenhar();
}

function desenhar() {
  const corpo = $('mk-corpo');
  if (!corpo) return;
  const SUBS = [['comparativo', 'table', 'Comparativo'], ['fichas', 'id-badge-2', 'Fichas'], ['swot', 'layout-grid', 'SWOT'], ['ideias', 'bulb', 'Ideias de ações']];
  const nIdeias = MD.ideias.filter(i => i.status === 'ideia').length;
  corpo.innerHTML = `
    <div class="mk-topo">
      <div class="mk-nav-per"><button class="iconbtn" onclick="CP.mm.ano(-1)" title="Ano anterior"><i class="ti ti-chevron-left"></i></button><b class="mk-per-tit">Mercado ${MV.ano}</b><button class="iconbtn" onclick="CP.mm.ano(1)" title="Próximo ano"><i class="ti ti-chevron-right"></i></button></div>
      <div class="seg">${SUBS.map(([k, i, l]) => `<button class="${MV.sub === k ? 'on' : ''}" onclick="CP.mm.sub('${k}')"><i class="ti ti-${i}"></i> ${l}${k === 'ideias' && nIdeias ? ` <em class="mm-n">${nIdeias}</em>` : ''}</button>`).join('')}</div>
    </div>
    <div id="mm-corpo"></div>`;
  ({ comparativo, fichas, swot, ideias })[MV.sub]();
}
mm.ano = n => { MV.ano += n; lsSet('cp-merc-ano', MV.ano); desenhar(); };
mm.sub = s => { MV.sub = s; lsSet('cp-merc-sub', s); desenhar(); };

/* ---------- copiar do ano anterior ---------- */
function avisoCopiar(oque) {
  const ant = MV.ano - 1;
  const temAnt = oque === 'swot' ? MD.swot.some(s => s.ano === ant) : MD.anal.some(a => a.ano === ant);
  const temAtual = oque === 'swot' ? MD.swot.some(s => s.ano === MV.ano) : ativos().every(c => analise(c.id));
  if (!temAnt || temAtual) return '';
  return `<div class="mm-copiar"><i class="ti ti-copy"></i><span>${oque === 'swot' ? `A SWOT de ${MV.ano} está vazia.` : `Ainda faltam análises de ${MV.ano}.`} Quer começar a partir de ${ant} e só atualizar o que mudou?</span><button class="btn-go" onclick="CP.mm.copiar('${oque}')">Copiar de ${ant}</button></div>`;
}
mm.copiar = async oque => {
  const ant = MV.ano - 1;
  if (oque === 'swot') {
    const l = MD.swot.filter(s => s.ano === ant).map(s => ({ ano: MV.ano, tipo: s.tipo, texto: s.texto, ordem: s.ordem }));
    if (l.length) MD.swot.push(...await q(sb.from('swot_itens').insert(l).select()));
    toast(`${l.length} itens copiados de ${ant}`);
  } else {
    const l = MD.anal.filter(a => a.ano === ant && conc(a.concorrente_id)?.ativo && !analise(a.concorrente_id)).map(a => {
      const o = { concorrente_id: a.concorrente_id, ano: MV.ano, notas: a.notas || {}, alterado_por: quem() };
      CAMPOS.forEach(([k]) => { o[k] = a[k]; });
      return o;
    });
    if (l.length) MD.anal.push(...await q(sb.from('concorrente_analises').insert(l).select()));
    toast(`${l.length} ${l.length === 1 ? 'análise copiada' : 'análises copiadas'} de ${ant}`);
  }
  desenhar();
};

/* ---------- comparativo ---------- */
const celNota = n => n ? `<td class="mm-nota n${Math.round(n)}">${String(n).replace('.', ',')}</td>` : '<td class="mm-nota n0">—</td>';
function comparativo() {
  const cs = ativos();
  const linhas = cs.map(c => ({ c, an: analise(c.id) }));
  const comNota = linhas.filter(l => media(l.an) != null);
  // onde cada critério está melhor e pior entre os concorrentes
  const destaque = CRITERIOS.map(([k, l]) => {
    const vals = comNota.map(x => ({ nome: x.c.nome, propria: x.c.propria, n: Number(x.an.notas?.[k]) || 0 })).filter(x => x.n);
    if (!vals.length) return null;
    const max = Math.max(...vals.map(v => v.n));
    return { l, lider: vals.filter(v => v.n === max).map(v => v.nome) };
  }).filter(Boolean);
  const cp = linhas.find(l => l.c.propria);
  $('mm-corpo').innerHTML = `
    ${avisoCopiar('anal')}
    <div class="mk-sec">
      <div class="mm-cab"><h3>Notas de ${MV.ano}</h3><button class="btn-sec" onclick="CP.mm.novoConc()"><i class="ti ti-plus"></i> Concorrente</button></div>
      <div class="is" style="margin-bottom:8px">Notas de 1 a 5 (5 é o melhor). Clique numa marca para abrir a ficha.</div>
      <div class="mm-tab-wrap"><table class="mm-tab">
        <thead><tr><th>Marca</th>${CRITERIOS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Média</th></tr></thead>
        <tbody>${linhas.map(({ c, an }) => `<tr class="${c.propria ? 'propria' : ''}" onclick="CP.mm.ficha('${c.id}')">
          <td class="mm-marca"><b>${esc(c.nome)}</b>${c.propria ? ' <span class="badge bp">nós</span>' : ''}${c.instagram ? `<div class="is">${igLink(c.instagram)}</div>` : ''}</td>
          ${CRITERIOS.map(([k]) => celNota(Number(an?.notas?.[k]) || 0)).join('')}
          <td class="mm-media">${fmtN(media(an))}</td></tr>`).join('')}</tbody>
      </table></div>
      ${cs.length < 2 ? '<div class="mk-vazio" style="margin-top:12px">Cadastre as concorrentes para comparar com a Casa Penna.</div>' : ''}
    </div>
    ${destaque.length ? `<div class="mk-sec"><h3>Quem lidera cada critério</h3><div class="mm-lideres">${destaque.map(d => `<div class="mm-lider"><span>${d.l}</span><b>${d.lider.map(esc).join(', ')}</b></div>`).join('')}</div>
      ${cp && media(cp.an) != null ? `<div class="is" style="margin-top:8px">${resumoCP(cp.an, comNota)}</div>` : ''}</div>` : ''}
    <div class="mk-sec"><h3>Pontos fortes e fracos</h3>
      <div class="mm-ff">${linhas.filter(l => l.an && (l.an.fortes || l.an.fracos)).map(({ c, an }) => `<div class="mm-ff-card ${c.propria ? 'propria' : ''}" onclick="CP.mm.ficha('${c.id}')">
        <b>${esc(c.nome)}</b>
        ${an.fortes ? `<div class="mm-ff-l bom"><i class="ti ti-thumb-up"></i><span>${esc(an.fortes)}</span></div>` : ''}
        ${an.fracos ? `<div class="mm-ff-l ruim"><i class="ti ti-thumb-down"></i><span>${esc(an.fracos)}</span></div>` : ''}
        ${an.aprender ? `<div class="mm-ff-l ideia"><i class="ti ti-bulb"></i><span>${esc(an.aprender)}</span></div>` : ''}
      </div>`).join('') || '<div class="mk-vazio">Os pontos fortes e fracos aparecem aqui quando as fichas forem preenchidas.</div>'}</div></div>`;
}
// em quais critérios a Casa Penna está acima ou abaixo da média das outras
function resumoCP(an, comNota) {
  const outros = comNota.filter(x => !x.c.propria);
  if (!outros.length) return '';
  const acima = [], abaixo = [];
  CRITERIOS.forEach(([k, l]) => {
    const n = Number(an.notas?.[k]); const vs = outros.map(o => Number(o.an.notas?.[k])).filter(Boolean);
    if (!n || !vs.length) return;
    const m = vs.reduce((s, v) => s + v, 0) / vs.length;
    if (n - m >= 0.5) acima.push(l.toLowerCase()); else if (m - n >= 0.5) abaixo.push(l.toLowerCase());
  });
  return [acima.length ? `<b>A Casa Penna está à frente em:</b> ${acima.join(', ')}.` : '', abaixo.length ? `<b>Atrás em:</b> ${abaixo.join(', ')}.` : ''].filter(Boolean).join(' ');
}

/* ---------- fichas ---------- */
function fichas() {
  const cs = ativos(), arq = MD.conc.filter(c => !c.ativo);
  $('mm-corpo').innerHTML = `
    ${avisoCopiar('anal')}
    <div class="mm-cab"><h3>Fichas de ${MV.ano}</h3><button class="btn-sec" onclick="CP.mm.novoConc()"><i class="ti ti-plus"></i> Concorrente</button></div>
    <div class="mm-fichas">${cs.map(c => {
      const an = analise(c.id), m = media(an);
      const preench = an ? CAMPOS.filter(([k]) => an[k]).length + CRITERIOS.filter(([k]) => an.notas?.[k]).length : 0;
      const total = CAMPOS.length + CRITERIOS.length;
      return `<div class="mm-ficha ${c.propria ? 'propria' : ''}" onclick="CP.mm.ficha('${c.id}')">
        <div class="mm-ficha-top"><b>${esc(c.nome)}</b>${c.propria ? '<span class="badge bp">nós</span>' : ''}<span class="mm-ficha-m">${fmtN(m)}</span></div>
        ${c.instagram ? `<div class="is">${igLink(c.instagram)}</div>` : ''}
        ${an?.faixa_preco ? `<div class="mm-ficha-l"><i class="ti ti-tag"></i>${esc(an.faixa_preco)}</div>` : ''}
        ${an?.canais ? `<div class="mm-ficha-l"><i class="ti ti-building-store"></i>${esc(an.canais)}</div>` : ''}
        <div class="mm-barra"><span style="width:${Math.round(preench / total * 100)}%"></span></div>
        <div class="is">${an ? `${preench} de ${total} campos preenchidos` : `Sem análise de ${MV.ano}`}</div>
      </div>`;
    }).join('')}
    <button class="mm-ficha mm-ficha-nova" onclick="CP.mm.novoConc()"><i class="ti ti-plus"></i>Nova concorrente</button></div>
    ${arq.length ? `<div class="mk-sec"><div class="is">Arquivadas: ${arq.map(c => `<button class="btn-link" onclick="CP.mm.ficha('${c.id}')">${esc(c.nome)}</button>`).join(' · ')}</div></div>` : ''}`;
}

mm.novoConc = () => {
  abrirModal(`<h3>Nova concorrente<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Nome da marca</label><input id="mc-nome" placeholder="Ex.: Trajes da Fulana"></div>
    <div class="r2"><div class="field"><label>Instagram</label><input id="mc-ig" placeholder="@perfil"></div>
    <div class="field"><label>Site</label><input id="mc-site" placeholder="opcional"></div></div>
    <div class="field"><label>Observações</label><textarea id="mc-obs" placeholder="Onde fica, há quanto tempo existe, quem são as donas…"></textarea></div>
    <div class="mact"><button class="btn-go" onclick="CP.mm.salvarNovo()">Cadastrar</button></div>`);
  setTimeout(() => $('mc-nome')?.focus(), 50);
};
mm.salvarNovo = async () => {
  const nome = $('mc-nome').value.trim();
  if (!nome) return toast('Informe o nome da marca', true);
  const c = await q(sb.from('concorrentes').insert({ nome, ativo: true, propria: false, instagram: $('mc-ig').value.trim() || null, site: $('mc-site').value.trim() || null, obs: $('mc-obs').value.trim() || null, ordem: MD.conc.length }).select().single());
  MD.conc.push(c);
  fecharModal(); desenhar(); mm.ficha(c.id);
};

mm.ficha = id => {
  const c = conc(id), an = analise(id) || { notas: {} };
  const ant = analise(id, MV.ano - 1);
  abrirModal(`<div class="mm-modal">
    <h3>${esc(c.nome)}${c.propria ? ' <span class="badge bp">nós</span>' : ''}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    ${c.propria ? '<div class="is" style="margin:-6px 0 10px">Avalie a Casa Penna com a mesma régua das concorrentes. É isso que permite comparar.</div>' : `
    <div class="r2"><div class="field"><label>Nome</label><input id="mf-nome" value="${esc(c.nome)}"></div>
    <div class="field"><label>Instagram</label><input id="mf-ig" value="${esc(c.instagram || '')}" placeholder="@perfil"></div></div>
    <div class="r2"><div class="field"><label>Site</label><input id="mf-site" value="${esc(c.site || '')}"></div>
    <div class="field"><label>Observações gerais</label><input id="mf-obs" value="${esc(c.obs || '')}" placeholder="Vale para todos os anos"></div></div>`}
    <div class="mm-ano-tit">Análise de ${MV.ano}${an.alterado_por ? `<span class="is"> · última alteração por ${esc(an.alterado_por)}</span>` : ''}</div>
    <div class="mm-notas">${CRITERIOS.map(([k, l]) => `<div class="mm-nota-l"><span>${l}${ant?.notas?.[k] ? `<em title="Nota de ${MV.ano - 1}">${MV.ano - 1}: ${ant.notas[k]}</em>` : ''}</span>
      <div class="mm-estrelas" data-k="${k}" data-v="${an.notas?.[k] || ''}">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${Number(an.notas?.[k]) >= n ? 'on' : ''}" onclick="CP.mm.nota(this,${n})" title="${n}">${n}</button>`).join('')}</div></div>`).join('')}</div>
    <div class="mm-campos">${CAMPOS.map(([k, l, ph]) => `<div class="field ${['fortes', 'fracos', 'aprender'].includes(k) ? 'mm-campo-' + k : ''}"><label>${l}</label><textarea id="mf-${k}" rows="${['fortes', 'fracos', 'aprender'].includes(k) ? 3 : 2}" placeholder="${ph}">${esc(an[k] || '')}</textarea></div>`).join('')}</div>
    <div class="mact">
      <button class="btn-go" onclick="CP.mm.salvarFicha('${id}')">Salvar</button>
      ${!c.propria ? `<button class="btn-sec" onclick="CP.mm.salvarFicha('${id}',true)"><i class="ti ti-bulb"></i> Salvar e anotar ideia de ação</button>` : ''}
      ${!c.propria ? `<button class="btn-link" onclick="CP.mm.arquivar('${id}')">${c.ativo ? 'Arquivar marca' : 'Reativar marca'}</button>` : ''}
      ${!c.propria ? `<button class="btn-danger" onclick="CP.mm.apagarConc('${id}')">Excluir</button>` : ''}
    </div></div>`);
};
mm.nota = (b, n) => {
  const box = b.parentElement;
  const v = Number(box.dataset.v) === n ? '' : n;   // clicar de novo na mesma nota apaga
  box.dataset.v = v;
  box.querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', v && i < v));
};
mm.salvarFicha = async (id, ideia = false) => {
  const c = conc(id);
  if (!c.propria) {
    const o = { nome: $('mf-nome').value.trim() || c.nome, instagram: $('mf-ig').value.trim() || null, site: $('mf-site').value.trim() || null, obs: $('mf-obs').value.trim() || null };
    Object.assign(c, await q(sb.from('concorrentes').update(o).eq('id', id).select().single()));
  }
  const notas = {};
  document.querySelectorAll('.mm-estrelas').forEach(e => { if (e.dataset.v) notas[e.dataset.k] = Number(e.dataset.v); });
  const o = { notas, alterado_por: quem(), alterado_em: new Date().toISOString() };
  CAMPOS.forEach(([k]) => { o[k] = $('mf-' + k).value.trim() || null; });
  const an = analise(id);
  if (an) Object.assign(an, await q(sb.from('concorrente_analises').update(o).eq('id', an.id).select().single()));
  else MD.anal.push(await q(sb.from('concorrente_analises').insert({ ...o, concorrente_id: id, ano: MV.ano }).select().single()));
  toast('Ficha salva');
  fecharModal(); desenhar();
  if (ideia) mm.novaIdeia({ origem_concorrente_id: id, descricao: o.aprender || '' });
};
mm.arquivar = async id => {
  const c = conc(id);
  Object.assign(c, await q(sb.from('concorrentes').update({ ativo: !c.ativo }).eq('id', id).select().single()));
  fecharModal(); desenhar();
};
mm.apagarConc = async id => {
  if (!confirm('Excluir esta marca e todas as análises dela, de todos os anos? Para só tirar da lista, use "Arquivar".')) return;
  await q(sb.from('concorrentes').delete().eq('id', id));
  MD.conc = MD.conc.filter(c => c.id !== id); MD.anal = MD.anal.filter(a => a.concorrente_id !== id);
  fecharModal(); desenhar();
};

/* ---------- arrastar (SWOT e ideias) ---------- */
let arr = null;
mm.arrastar = (e, tab, id) => { arr = { tab, id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); document.body.classList.add('arrastando'); };
mm.fim = () => { arr = null; document.body.classList.remove('arrastando'); document.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo')); };
mm.sobre = (e, tab) => { if (!arr || arr.tab !== tab) return; e.preventDefault(); e.currentTarget.classList.add('alvo'); };
mm.sai = e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('alvo'); };
mm.soltar = async (e, tab, campo, valor) => {
  e.preventDefault();
  const a = arr; mm.fim();
  if (!a || a.tab !== tab) return;
  const lista = tab === 'swot' ? MD.swot : MD.ideias;
  const it = lista.find(x => x.id === a.id);
  if (!it || it[campo] === valor) return;
  const antes = it[campo]; it[campo] = valor; desenhar();
  const { error } = await sb.from(tab === 'swot' ? 'swot_itens' : 'ideias_acao').update({ [campo]: valor }).eq('id', it.id);
  if (error) { it[campo] = antes; desenhar(); toast('Não foi possível mover', true); }
};
const alvo = (tab, campo, valor) => `ondragover="CP.mm.sobre(event,'${tab}')" ondragleave="CP.mm.sai(event)" ondrop="CP.mm.soltar(event,'${tab}','${campo}','${valor}')"`;
// texto editado direto no cartão
const editavel = (tab, id, campo, txt, ph) => `<div class="mm-edit" contenteditable="true" spellcheck="true" data-ph="${ph}"
  onclick="event.stopPropagation()" onfocus="const c=this.closest('[draggable]');if(c)c.draggable=false"
  onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();this.blur()}" onblur="CP.mm.salvarTexto('${tab}','${id}','${campo}',this)">${esc(txt || '')}</div>`;
mm.salvarTexto = async (tab, id, campo, el) => {
  const card = el.closest('[draggable="false"]');
  if (card) card.draggable = true;
  const lista = tab === 'swot' ? MD.swot : MD.ideias;
  const it = lista.find(x => x.id === id);
  const v = el.innerText.trim();
  if (!it || v === (it[campo] || '')) return;
  if (!v && campo !== 'descricao') { el.textContent = it[campo]; return toast('O texto não pode ficar vazio', true); }
  it[campo] = v || null;
  await q(sb.from(tab === 'swot' ? 'swot_itens' : 'ideias_acao').update({ [campo]: v || null }).eq('id', id));
};

/* ---------- SWOT ---------- */
function swot() {
  const itens = MD.swot.filter(s => s.ano === MV.ano);
  $('mm-corpo').innerHTML = `
    ${avisoCopiar('swot')}
    <div class="is mk-sec" style="margin-bottom:10px">Forças e fraquezas são da Casa Penna (por dentro); oportunidades e ameaças vêm do mercado (por fora). Ligue cada item a uma ação do plano, ou transforme em ideia de ação. Arraste para mudar de quadro.</div>
    <div class="mm-swot">${SWOT.map(([t, l, sub, ic]) => {
      const lt = itens.filter(s => s.tipo === t);
      return `<div class="mm-q mm-q-${t}" ${alvo('swot', 'tipo', t)}>
        <div class="mm-q-cab"><i class="ti ${ic}"></i><div><b>${l}</b><span>${sub}</span></div><em>${lt.length}</em></div>
        ${lt.map(s => {
          const a = acao(s.acao_id), id2 = MD.ideias.find(i => i.origem_swot_id === s.id);
          return `<div class="mm-item" draggable="true" ondragstart="CP.mm.arrastar(event,'swot','${s.id}')" ondragend="CP.mm.fim()">
            ${editavel('swot', s.id, 'texto', s.texto, '')}
            <div class="mm-item-pe">
              ${a ? `<button class="mm-chip" style="--cor:${a.cor || '#8a6d3b'}" onclick="CP.mm.ligar('${s.id}')" title="Trocar ação"><span></span>${esc(a.nome)}</button>` : `<button class="btn-link" onclick="CP.mm.ligar('${s.id}')"><i class="ti ti-link"></i> ligar a uma ação</button>`}
              ${id2 ? `<span class="mm-chip ideia" onclick="CP.mm.sub('ideias')"><i class="ti ti-bulb"></i>virou ideia</span>` : `<button class="btn-link" onclick="CP.mm.swotIdeia('${s.id}')" title="Transformar em ideia de ação"><i class="ti ti-bulb"></i> ideia</button>`}
              <button class="iconbtn mm-del" onclick="CP.mm.apagarSwot('${s.id}')" title="Excluir"><i class="ti ti-trash"></i></button>
            </div></div>`;
        }).join('')}
        <input class="inp mk-ideia" placeholder="+ ${l === 'Forças' ? 'Nova força' : l === 'Fraquezas' ? 'Nova fraqueza' : l === 'Oportunidades' ? 'Nova oportunidade' : 'Nova ameaça'} (Enter)" onkeydown="if(event.key==='Enter')CP.mm.novoSwot(this,'${t}')">
      </div>`;
    }).join('')}</div>`;
}
mm.novoSwot = async (el, tipo) => {
  const texto = el.value.trim();
  if (!texto) return;
  el.disabled = true;
  MD.swot.push(await q(sb.from('swot_itens').insert({ ano: MV.ano, tipo, texto, ordem: MD.swot.filter(s => s.ano === MV.ano && s.tipo === tipo).length }).select().single()));
  swot();
  document.querySelector(`.mm-q-${tipo} .mk-ideia`)?.focus();
};
mm.apagarSwot = async id => {
  if (!confirm('Excluir este item da SWOT?')) return;
  await q(sb.from('swot_itens').delete().eq('id', id));
  MD.swot = MD.swot.filter(s => s.id !== id); swot();
};
mm.ligar = id => {
  const s = MD.swot.find(x => x.id === id);
  const acs = S.acoes.filter(a => a.tipo !== 'negociacao' && a.ativo !== false);
  abrirModal(`<h3>Ligar a uma ação<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="is" style="margin-bottom:10px">“${esc(s.texto)}”</div>
    <div class="mm-lista-acoes">${acs.map(a => `<button class="mm-op ${s.acao_id === a.id ? 'on' : ''}" onclick="CP.mm.ligarOk('${id}','${a.id}')"><span class="mk-pt" style="--cor:${a.cor || '#8a6d3b'}"></span>${esc(a.nome)}</button>`).join('')}</div>
    ${s.acao_id ? `<div class="mact"><button class="btn-link" onclick="CP.mm.ligarOk('${id}','')">Desligar da ação</button></div>` : ''}`);
};
mm.ligarOk = async (id, acaoId) => {
  const s = MD.swot.find(x => x.id === id);
  s.acao_id = acaoId || null;
  await q(sb.from('swot_itens').update({ acao_id: s.acao_id }).eq('id', id));
  fecharModal(); swot();
};
mm.swotIdeia = id => { const s = MD.swot.find(x => x.id === id); mm.novaIdeia({ origem_swot_id: id, descricao: s.texto }); };

/* ---------- ideias de ações ---------- */
const origem = i => {
  if (i.origem_concorrente_id && conc(i.origem_concorrente_id)) return `<span class="mm-origem"><i class="ti ti-building-store"></i>${esc(conc(i.origem_concorrente_id).nome)}</span>`;
  const s = i.origem_swot_id && MD.swot.find(x => x.id === i.origem_swot_id);
  if (s) return `<span class="mm-origem" title="${esc(s.texto)}"><i class="ti ti-layout-grid"></i>SWOT ${s.ano} · ${SWOT.find(x => x[0] === s.tipo)[1].toLowerCase()}</span>`;
  return '';
};
function ideias() {
  const lista = MD.ideias.filter(i => MV.verDescartadas || i.status !== 'descartada');
  const desc = MD.ideias.filter(i => i.status === 'descartada').length;
  $('mm-corpo').innerHTML = `
    <div class="mm-cab"><div class="is">Pequenas ações para implementar com o tempo. Valem para todos os anos. Arraste para mudar a situação.</div>
      ${desc ? `<label class="mk-check"><input type="checkbox" ${MV.verDescartadas ? 'checked' : ''} onchange="CP.mm.tgDesc()"> Mostrar descartadas (${desc})</label>` : ''}</div>
    <div class="mk-kanban" style="--cols:${ST_IDEIA.length + (MV.verDescartadas ? 1 : 0)}">${[...ST_IDEIA, ...(MV.verDescartadas ? [['descartada', 'Descartada']] : [])].map(([st, l]) => {
      const col = lista.filter(i => i.status === st);
      return `<div class="mk-col mm-st-${st}" ${alvo('ideias', 'status', st)}>
        <div class="mk-col-cab"><i></i><b>${l}</b><span>${col.length}</span></div>
        ${st === 'ideia' ? `<input class="inp mk-ideia" placeholder="+ Nova ideia (Enter)" onkeydown="if(event.key==='Enter')CP.mm.ideiaRapida(this)">` : ''}
        ${col.map(i => {
          const a = acao(i.acao_id);
          return `<div class="mm-idc" draggable="true" ondragstart="CP.mm.arrastar(event,'ideias','${i.id}')" ondragend="CP.mm.fim()">
            <div class="mm-idc-tit">${editavel('ideias', i.id, 'titulo', i.titulo, '')}</div>
            ${editavel('ideias', i.id, 'descricao', i.descricao, '+ detalhes')}
            <div class="mm-item-pe">${origem(i)}
              ${a ? `<button class="mm-chip" style="--cor:${a.cor || '#8a6d3b'}" onclick="CP.mk.abrir('${a.id}')" title="Abrir a ação"><span></span>${esc(a.nome)}</button>` : st !== 'descartada' ? `<button class="btn-link" onclick="CP.mm.virarAcao('${i.id}')"><i class="ti ti-arrow-right"></i> virar ação</button>` : ''}
              <button class="iconbtn mm-del" onclick="CP.mm.ideiaMenu('${i.id}')" title="Mais"><i class="ti ti-dots"></i></button>
            </div></div>`;
        }).join('') || (st === 'ideia' ? '' : '<div class="mk-vazio">Arraste uma ideia para cá</div>')}
      </div>`;
    }).join('')}</div>`;
}
mm.tgDesc = () => { MV.verDescartadas = !MV.verDescartadas; ideias(); };
mm.ideiaRapida = async el => {
  const titulo = el.value.trim();
  if (!titulo) return;
  el.disabled = true;
  MD.ideias.push(await q(sb.from('ideias_acao').insert({ titulo, status: 'ideia', ano: MV.ano, criado_por: quem() }).select().single()));
  ideias(); document.querySelector('.mm-st-ideia .mk-ideia')?.focus();
};
mm.novaIdeia = (pre = {}) => {
  abrirModal(`<h3>Nova ideia de ação<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    ${pre.origem_concorrente_id ? `<div class="is" style="margin-bottom:8px">A partir de ${esc(conc(pre.origem_concorrente_id)?.nome || '')}</div>` : ''}
    <div class="field"><label>Ideia</label><input id="ni-tit" placeholder="Ex.: kit de retirada com cartão escrito à mão"></div>
    <div class="field"><label>Detalhes</label><textarea id="ni-desc">${esc(pre.descricao || '')}</textarea></div>
    <div class="mact"><button class="btn-go" onclick='CP.mm.salvarIdeia(${JSON.stringify({ c: pre.origem_concorrente_id || null, s: pre.origem_swot_id || null })})'>Guardar ideia</button></div>`);
  setTimeout(() => $('ni-tit')?.focus(), 50);
};
mm.salvarIdeia = async o => {
  const titulo = $('ni-tit').value.trim();
  if (!titulo) return toast('Escreva a ideia', true);
  MD.ideias.push(await q(sb.from('ideias_acao').insert({ titulo, descricao: $('ni-desc').value.trim() || null, origem_concorrente_id: o.c, origem_swot_id: o.s, status: 'ideia', ano: MV.ano, criado_por: quem() }).select().single()));
  fecharModal(); toast('Ideia guardada em Ideias de ações'); desenhar();
};
mm.ideiaMenu = id => {
  const i = MD.ideias.find(x => x.id === id);
  abrirModal(`<h3>${esc(i.titulo)}<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="mm-lista-acoes">
      ${[...ST_IDEIA, ['descartada', 'Descartada']].map(([v, l]) => `<button class="mm-op ${i.status === v ? 'on' : ''}" onclick="CP.mm.ideiaStatus('${id}','${v}')">${l}</button>`).join('')}
    </div>
    <div class="mact">${!i.acao_id ? `<button class="btn-go" onclick="CP.mm.virarAcao('${id}')"><i class="ti ti-arrow-right"></i> Virar ação</button>` : ''}
    <button class="btn-danger" onclick="CP.mm.apagarIdeia('${id}')">Excluir ideia</button></div>`);
};
mm.ideiaStatus = async (id, st) => {
  const i = MD.ideias.find(x => x.id === id);
  i.status = st; await q(sb.from('ideias_acao').update({ status: st }).eq('id', id));
  fecharModal(); ideias();
};
mm.apagarIdeia = async id => {
  if (!confirm('Excluir esta ideia?')) return;
  await q(sb.from('ideias_acao').delete().eq('id', id));
  MD.ideias = MD.ideias.filter(x => x.id !== id); fecharModal(); desenhar();
};
// cria uma ação no plano a partir da ideia (planejada, sem data), já ligada a ela
mm.virarAcao = async id => {
  const i = MD.ideias.find(x => x.id === id);
  if (!confirm(`Criar a ação “${i.titulo}” no plano de marketing?`)) return;
  const usadas = S.acoes.map(a => a.cor);
  const cor = PALETA.find(c => !usadas.includes(c)) || PALETA[S.acoes.length % PALETA.length];
  const a = await q(sb.from('acoes').insert({ nome: i.titulo, tipo: 'campanha', status: 'planejada', cor, ativo: true, usa_em_vendas: false, objetivo: i.descricao || null }).select().single());
  S.acoes.push(a);
  i.acao_id = a.id; i.status = 'planejada';
  await q(sb.from('ideias_acao').update({ acao_id: a.id, status: 'planejada' }).eq('id', id));
  fecharModal(); ideias();
  toast('Ação criada. Clique no nome dela no cartão para abrir e completar.');
};
