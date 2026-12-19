import { sb, CANAIS, ORIGENS_CLIENTE, TIPOS_PRODUTO } from './config.js?v=29';
import { $, esc, brl, num, r2, inputNum, hoje, digitos, fone, semAcento, toast, msgErro, sw, abrirModal, fecharModal } from './ui.js?v=29';
import { S, CP, isAdmin, taxaDe, recarregarEmbGrupos, contaSugerida, lembrarConta } from './state.js?v=29';
import { camposEndereco, lerEndereco, temEndereco, enderecoTexto, CAMPOS_END } from './clientes.js?v=29';

let NV;
const nv = (CP.nv = {});

function novaLinhaPag(formaId, valor) {
  return { formaId, parcelas: 1, valor, embaixadoraId: '', contaId: contaSugerida(formaId) };
}

function nova() {
  NV = {
    data: hoje(),
    cliente: null, novoCliente: null, busca: '',
    buscaProd: '',
    itens: [],                 // {key, produto_id, tipo, descricao, colecao, qtd, preco, preco_tabela, brinde}
    acaoId: '', modoDesc: 'pct', descPct: 0, descValor: 0, embaixadoraId: '', grupoId: '', pctAutoGrupo: true,
    canal: 'atelie', freteCobrado: 0, freteCusto: 0,
    retirado: true, obs: '',
    pag: [novaLinhaPag(S.formas.find(f => f.ativo && f.tipo === 'pix')?.id || S.formas[0]?.id, 0)],
    pagAuto: true, salvando: false,
    editId: null, numero: null, pagoAntes: 0, grupoOrig: '', vestidosOrig: 0,
    endEdit: false, endCli: {},
  };
}

export function telaNova(editId) {
  if (editId) return telaEditarVenda(editId);
  nova();
  render();
}

/* ============ cálculos ============ */
const acaoSel = () => S.acoes.find(a => a.id === NV.acaoId);
const subtotal = () => r2(NV.itens.reduce((s, i) => s + i.qtd * (i.brinde ? 0 : i.preco), 0));
const vestidosNaVenda = () => NV.itens.filter(i => i.tipo === 'vestido').reduce((s, i) => s + i.qtd, 0);
function desconto() {
  const sub = subtotal();
  if (!NV.acaoId) return 0;
  if (NV.modoDesc === 'pct') return r2(sub * (num(NV.descPct) / 100));
  return Math.min(r2(num(NV.descValor)), sub);
}
const frete = () => NV.canal === 'online' ? r2(num(NV.freteCobrado)) : 0;
const total = () => r2(subtotal() - desconto() + frete());
const pago = () => r2(NV.pag.reduce((s, p) => s + num(p.valor), 0));
const forma = id => S.formas.find(f => f.id === id);

// trajes do grupo sem contar esta própria venda (quando ela está sendo editada)
const trajesGrupo = g => (Number(g?.trajes) || 0) - (NV.editId && g?.id === NV.grupoOrig ? NV.vestidosOrig : 0);
function faixaGrupo(trajes) {
  if (trajes >= 19) return 30;
  if (trajes >= 13) return 25;
  if (trajes >= 8) return 20;
  return 0;
}
function aplicarFaixaGrupo() {
  const a = acaoSel();
  if (a?.tipo !== 'grupos' || !NV.grupoId || !NV.pctAutoGrupo) return;
  const g = S.grupos.find(x => x.id === NV.grupoId);
  NV.modoDesc = 'pct';
  NV.descPct = faixaGrupo(trajesGrupo(g) + vestidosNaVenda());
}

/* ============ tela ============ */
// guarda o que foi digitado nos campos de endereço antes de redesenhar a tela
function guardarEndereco() {
  if (NV.novoCliente && $('nce-cep')) Object.assign(NV.novoCliente, lerEndereco('nce'));
  if (NV.endEdit && $('ve-cep')) Object.assign(NV.endCli, lerEndereco('ve'));
}

function render() {
  guardarEndereco();
  aplicarFaixaGrupo();
  const ed = !!NV.editId;
  $('view').innerHTML = `
    <div class="page-title">${ed ? `Editar venda #${NV.numero}` : 'Nova venda'}</div>
    ${ed ? `<div class="info" style="margin:0 16px 12px">Corrija cliente, peças, desconto, canal ou frete. Os pagamentos não mudam aqui: ajuste no detalhe da venda.</div>` : ''}
    ${blocoCliente()}
    ${blocoPecas()}
    ${blocoDesconto()}
    ${blocoEntrega()}
    ${ed ? '' : blocoPagamento()}
    <div class="card">
      <div class="r2">
        <div class="field"><label>Data da venda</label><input type="date" value="${NV.data}" onchange="CP.nv.set('data',this.value)"></div>
        <div class="field"><label>Observação</label><input value="${esc(NV.obs)}" placeholder="Opcional" oninput="CP.nv.set('obs',this.value)"></div>
      </div>
    </div>
    <div class="savebar">
      <div class="row" id="nv-desc-bar" style="padding-bottom:4px"></div>
      <div class="row"><span class="muted">Total da venda</span><b id="nv-total" style="font-size:20px">${brl(total())}</b></div>
      <div id="nv-falta"></div>
      <button class="btn-go" id="nv-salvar" onclick="CP.nv.salvar()">${ed ? 'Salvar alterações' : 'Salvar venda'}</button>
      ${ed ? `<button class="btn-link" style="width:100%" onclick="CP.nv.desistir()">Desistir e voltar</button>` : ''}
    </div>`;
  resumo();
}

function blocoCliente() {
  let corpo;
  if (NV.cliente) {
    const c = NV.cliente;
    corpo = `<div class="item"><div class="im"><div class="in">${esc(c.nome)}</div><div class="is">${esc(fone(c.telefone)) || 'sem telefone'}</div></div>
      <button class="btn-link" onclick="CP.nv.trocarCliente()">Trocar</button></div>`;
  } else if (NV.novoCliente) {
    const c = NV.novoCliente;
    corpo = `<div class="field"><label>Nome</label><input id="nc-nome" value="${esc(c.nome)}" oninput="CP.nv.nc('nome',this.value)" autocomplete="off"></div>
      <div class="field"><label>Telefone (WhatsApp)</label><input id="nc-tel" value="${esc(c.telefone)}" inputmode="tel" oninput="CP.nv.nc('telefone',this.value)"></div>
      ${c.comEnd || NV.canal === 'online' ? '' : `<div class="field"><label>Cidade</label><input value="${esc(c.cidade)}" oninput="CP.nv.nc('cidade',this.value)"></div>`}
      <div class="field"><label>Como conheceu a Casa Penna?</label></div>
      <div class="chips">${ORIGENS_CLIENTE.map(([v, l]) => `<button class="chip sm ${c.origem === v ? 'on' : ''}" onclick="CP.nv.nc('origem','${v}',true)">${l}</button>`).join('')}</div>
      ${c.comEnd || NV.canal === 'online' ? `<div class="card-title" style="margin-top:12px">Endereço para envio <span class="right" style="text-transform:none;letter-spacing:0">opcional</span></div>${camposEndereco(c, 'nce')}`
        : `<button class="btn-link" onclick="CP.nv.nc('comEnd',true,true)">+ Adicionar endereço (opcional)</button><br>`}
      <button class="btn-link" onclick="CP.nv.trocarCliente()">Cancelar e buscar cliente</button>`;
  } else {
    corpo = `<input class="inp" id="nv-busca" placeholder="Buscar por nome ou telefone" value="${esc(NV.busca)}" oninput="CP.nv.buscar(this.value)" autocomplete="off">
      <div id="nv-res">${resultadosCliente()}</div>
      <button class="btn-sec" style="margin-top:10px" onclick="CP.nv.novaCliente()"><i class="ti ti-user-plus"></i> Nova cliente</button>`;
  }
  return `<div class="card"><div class="card-title"><span class="step">1</span> Cliente</div>${corpo}</div>`;
}

function resultadosCliente() {
  const b = NV.busca.trim();
  if (b.length < 2) return '';
  const d = digitos(b), t = semAcento(b);
  const r = S.clientes.filter(c => (d.length >= 3 && digitos(c.telefone).includes(d)) || semAcento(c.nome).includes(t)).slice(0, 8);
  if (!r.length) return `<div class="empty">Nenhuma cliente encontrada.</div>`;
  return r.map(c => `<div class="item click" onclick="CP.nv.escolherCliente('${c.id}')">
    <div class="im"><div class="in">${esc(c.nome)}</div><div class="is">${esc(fone(c.telefone)) || 'sem telefone'}${c.cidade ? ' · ' + esc(c.cidade) : ''}</div></div>
    <i class="ti ti-chevron-right" style="color:var(--text3)"></i></div>`).join('');
}

function blocoPecas() {
  const carrinho = NV.itens.length ? NV.itens.map(i => `<div class="item">
      <div class="im"><div class="in">${esc(i.descricao)}</div>
        <div class="is">${i.brinde ? '<span class="badge bp">brinde</span> ' : ''}${brl(i.brinde ? 0 : i.preco)}${i.qtd > 1 ? ' cada' : ''}
          · <button class="btn-link" style="padding:0;font-size:12px" onclick="CP.nv.brinde('${i.key}')">${i.brinde ? 'tirar brinde' : 'marcar como brinde'}</button></div></div>
      <div class="qty"><button onclick="CP.nv.qtd('${i.key}',-1)">−</button><span>${i.qtd}</span><button onclick="CP.nv.qtd('${i.key}',1)">+</button></div>
    </div>`).join('') + `<div class="row" style="margin-top:6px"><span class="muted">Subtotal</span><b>${brl(subtotal())}</b></div>`
    : `<div class="empty" style="padding:12px">Busque o produto acima para adicionar.</div>`;
  return `<div class="card"><div class="card-title"><span class="step">2</span> Peças</div>
    ${!S.produtos.length ? `<div class="warn">Nenhum produto cadastrado ainda. ${isAdmin() ? 'Use "+ Cadastrar novo produto" aqui embaixo.' : 'Peça para uma administradora cadastrar.'}</div>` : ''}
    <input class="inp" id="nv-prod" placeholder="Buscar produto: nome, tipo ou coleção" autocomplete="off" value="${esc(NV.buscaProd || '')}"
      oninput="CP.nv.buscaProd(this.value)" onfocus="CP.nv.buscaProd(this.value)">
    <div id="nv-prod-res"></div>
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:4px">
      ${isAdmin() ? '<button class="btn-link" onclick="CP.nv.novoProduto()">+ Cadastrar novo produto</button>' : ''}
      <button class="btn-link" onclick="CP.nv.itemAvulso()">+ Item avulso</button>
    </div>
    <div style="margin-top:8px">${carrinho}</div></div>`;
}

const ordemTipo = t => TIPOS_PRODUTO.findIndex(x => x[0] === t);
const nomeTipo = t => (TIPOS_PRODUTO.find(x => x[0] === t) || [t, t])[1];
function resultadosProduto() {
  const b = semAcento(NV.buscaProd || '').trim();
  const palavras = b.split(/\s+/).filter(Boolean);
  const ativos = S.produtos.filter(p => p.ativo);
  if (!ativos.length) return '';
  const achados = ativos
    .filter(p => { const txt = semAcento(`${p.nome} ${nomeTipo(p.tipo)} ${p.colecao || ''}`); return palavras.every(w => txt.includes(w)); })
    .sort((a, c) => ordemTipo(a.tipo) - ordemTipo(c.tipo) || a.nome.localeCompare(c.nome));
  const mostra = achados.slice(0, 12);
  const linhas = mostra.map(p => `<div class="item click" onclick="CP.nv.add('${p.id}')">
      <div class="im"><div class="in" style="white-space:normal">${esc(p.nome)}</div><div class="is">${nomeTipo(p.tipo)}${p.colecao ? ' · ' + esc(p.colecao) : ''}</div></div>
      <div class="iv" style="color:var(--c1)">${brl(p.preco)}</div><i class="ti ti-plus" style="color:var(--c1);font-size:18px"></i></div>`).join('');
  const resto = achados.length > mostra.length ? `<div class="is" style="padding:6px 0">Mais ${achados.length - mostra.length} produto(s): continue digitando para filtrar.</div>` : '';
  const vazio = !achados.length ? `<div class="empty" style="padding:10px">Nenhum produto com "${esc(NV.buscaProd)}".${isAdmin() ? ` <button class="btn-link" onclick="CP.nv.novoProduto()">Cadastrar agora</button>` : ''}</div>` : '';
  return `<div style="border:1px solid var(--border2);border-radius:12px;padding:0 12px;margin-top:6px;max-height:330px;overflow-y:auto">${linhas}${resto}${vazio}</div>`;
}

function blocoDesconto() {
  const acoes = S.acoes.filter(x => (x.ativo && x.usa_em_vendas) || x.id === NV.acaoId);
  const a = acaoSel();
  let extra = '';
  if (a) {
    if (a.tipo === 'embaixadoras') {
      const embs = S.embaixadoras.filter(e => e.ativo);
      const ok = subtotal() >= 500 || vestidosNaVenda() > 0;
      extra += `<div class="field"><label>Embaixadora do cupom</label><select onchange="CP.nv.set('embaixadoraId',this.value,true)">
        <option value="">Escolha…</option>${embs.map(e => `<option value="${e.id}" ${NV.embaixadoraId === e.id ? 'selected' : ''}>${esc(e.nome)} (${e.vendas} vendas)</option>`).join('')}</select></div>
        ${!embs.length ? '<div class="warn">Nenhuma embaixadora cadastrada.</div>' : ''}
        ${NV.itens.length && !ok ? '<div class="warn">Pela regra, o cupom vale só para compras com vestido ou a partir de R$ 500.</div>' : ''}`;
    }
    if (a.tipo === 'grupos') {
      const gs = S.grupos.filter(g => g.ativo);
      const g = gs.find(x => x.id === NV.grupoId);
      extra += `<div class="field"><label>Grupo</label><select onchange="CP.nv.set('grupoId',this.value,true)">
        <option value="">Escolha…</option>${gs.map(x => `<option value="${x.id}" ${NV.grupoId === x.id ? 'selected' : ''}>${esc(x.nome)} (${trajesGrupo(x)} trajes)</option>`).join('')}</select></div>
        ${!gs.length ? '<div class="warn">Nenhum grupo cadastrado.</div>' : ''}
        ${g ? `<div class="info">Com esta venda o grupo chega a <b>${trajesGrupo(g) + vestidosNaVenda()} trajes</b> → faixa de <b>${faixaGrupo(trajesGrupo(g) + vestidosNaVenda())}%</b> (8–12: 20% · 13–18: 25% · 19+: 30%).</div>` : ''}`;
    }
    const rapidos = a.tipo === 'lancamento' ? [15, 20, 25] : [];
    extra += `<div class="chips">
        <button class="chip sm ${NV.modoDesc === 'pct' ? 'on' : ''}" onclick="CP.nv.set('modoDesc','pct',true)">Em %</button>
        <button class="chip sm ${NV.modoDesc === 'valor' ? 'on' : ''}" onclick="CP.nv.set('modoDesc','valor',true)">Em R$</button>
        ${rapidos.map(p => `<button class="chip sm ${NV.modoDesc === 'pct' && num(NV.descPct) === p ? 'on' : ''}" onclick="CP.nv.pctRapido(${p})">${p}%</button>`).join('')}
      </div>
      <div class="r2">
        <div class="field"><label>${NV.modoDesc === 'pct' ? 'Desconto (%)' : 'Desconto (R$)'}</label>
          <input inputmode="decimal" value="${inputNum(NV.modoDesc === 'pct' ? NV.descPct : NV.descValor)}" oninput="CP.nv.desc(this.value)" onkeyup="CP.nv.desc(this.value)" onchange="CP.nv.desc(this.value)"></div>
        <div class="field"><label>Desconto aplicado</label><div class="inp" id="nv-desc-val" style="background:var(--c1bg);color:var(--c1);font-weight:600;border-color:var(--c1light)">${brl(desconto())}</div></div>
      </div>`;
  }
  return `<div class="card"><div class="card-title"><span class="step">3</span> Desconto</div>
    <div class="chips">
      <button class="chip sm ${!NV.acaoId ? 'on' : ''}" onclick="CP.nv.acao('')">Sem desconto</button>
      ${acoes.map(x => `<button class="chip sm ${NV.acaoId === x.id ? 'on' : ''}" onclick="CP.nv.acao('${x.id}')">${esc(x.nome)}</button>`).join('')}
    </div>${extra}</div>`;
}

function blocoEntrega() {
  const online = NV.canal === 'online';
  return `<div class="card"><div class="card-title"><span class="step">4</span> Onde foi a venda</div>
    <div class="chips">${CANAIS.map(([v, l]) => `<button class="chip sm ${NV.canal === v ? 'on' : ''}" onclick="CP.nv.canal('${v}')">${l}</button>`).join('')}</div>
    ${online ? `<div class="r2">
      <div class="field"><label>Frete cobrado</label><input inputmode="decimal" value="${inputNum(NV.freteCobrado)}" oninput="CP.nv.set('freteCobrado',this.value)"></div>
      <div class="field"><label>Frete pago</label><input inputmode="decimal" value="${inputNum(NV.freteCusto)}" oninput="CP.nv.set('freteCusto',this.value)"></div>
    </div><div class="hint" style="font-size:11px;color:var(--text3);margin-bottom:8px">Frete cobrado entra no total da cliente. Frete pago vira despesa no financeiro.</div>
    ${blocoEnderecoEnvio()}` : ''}
    <div class="toggle" onclick="CP.nv.set('retirado',${!NV.retirado},true)"><span>${online ? 'Pedido já enviado' : 'Cliente já levou as peças'}</span>${sw(NV.retirado)}</div>
  </div>`;
}

function blocoEnderecoEnvio() {
  if (!NV.cliente) return NV.novoCliente ? '' : '<div class="is" style="margin-bottom:8px">Escolha a cliente para ver o endereço de envio.</div>';
  if (NV.endEdit) return `<div class="card-title" style="margin-top:8px">Endereço de ${esc(NV.cliente.nome.split(' ')[0])} <span class="right" style="text-transform:none;letter-spacing:0">opcional</span></div>
    ${camposEndereco(NV.endCli, 've')}
    <div class="is" style="margin-bottom:8px">Fica salvo no cadastro da cliente junto com a venda.</div>`;
  if (temEndereco(NV.cliente)) return `<div class="info" style="white-space:pre-line"><b>Enviar para:</b>\n${esc(enderecoTexto(NV.cliente))}</div>
    <button class="btn-link" onclick="CP.nv.editarEnd()">Alterar endereço</button>`;
  return `<div class="warn">Cliente sem endereço cadastrado. <button class="btn-link" style="padding:0" onclick="CP.nv.editarEnd()">Adicionar agora</button></div>`;
}

function blocoPagamento() {
  const formas = S.formas.filter(f => f.ativo);
  const linhas = NV.pag.map((p, idx) => {
    const f = forma(p.formaId);
    const embs = S.embaixadoras.filter(e => Number(e.credito_saldo) > 0);
    return `<div style="${idx ? 'border-top:1px solid var(--border);padding-top:12px;margin-top:4px' : ''}">
      <div class="chips">${formas.map(x => `<button class="chip sm ${p.formaId === x.id ? 'on' : ''}" onclick="CP.nv.pagForma(${idx},'${x.id}')">${esc(x.nome)}</button>`).join('')}</div>
      <div class="r2">
        <div class="field"><label>Valor</label><input id="pg-valor-${idx}" inputmode="decimal" value="${inputNum(p.valor)}" oninput="CP.nv.pagValor(${idx},this.value)"></div>
        ${f && f.max_parcelas > 1 ? `<div class="field"><label>Parcelas</label><select onchange="CP.nv.pagParc(${idx},this.value)">
          ${Array.from({ length: f.max_parcelas }, (_, i) => i + 1).map(n => `<option value="${n}" ${p.parcelas === n ? 'selected' : ''}>${n}x (taxa ${inputNum(taxaDe(f.id, n))}%)</option>`).join('')}</select></div>` : '<div></div>'}
      </div>
      ${f?.tipo === 'credito_loja' ? `<div class="field"><label>Crédito de qual embaixadora?</label><select onchange="CP.nv.pagEmb(${idx},this.value)">
        <option value="">Escolha…</option>${embs.map(e => `<option value="${e.id}" ${p.embaixadoraId === e.id ? 'selected' : ''}>${esc(e.nome)} · saldo ${brl(e.credito_saldo)}</option>`).join('')}</select></div>
        ${!embs.length ? '<div class="warn">Nenhuma embaixadora com crédito disponível.</div>' : ''}` : ''}
      ${f && f.tipo !== 'credito_loja' ? `<div class="field" style="margin-bottom:4px"><label>Recebido em</label></div>
        <div class="chips">${S.contas.filter(c => c.ativo).map(c => `<button class="chip sm ${p.contaId === c.id ? 'on' : ''}" onclick="CP.nv.pagConta(${idx},'${c.id}')">${esc(c.nome)}</button>`).join('')}</div>` : ''}
      <div class="is" id="pg-liq-${idx}"></div>
      ${NV.pag.length > 1 ? `<button class="btn-link" onclick="CP.nv.pagRemover(${idx})">Remover esta forma</button>` : ''}
    </div>`;
  }).join('');
  return `<div class="card"><div class="card-title"><span class="step">5</span> Pagamento</div>
    ${linhas}
    <button class="btn-link" onclick="CP.nv.pagAdd()">+ Dividir em outra forma de pagamento</button>
    <div class="hint" style="font-size:11px;color:var(--text3)">Se a cliente vai pagar depois (Pix parcelado, grupos), lance só o que ela pagou hoje. O saldo fica em aberto na venda.</div>
  </div>`;
}

/* atualiza totais sem redesenhar a tela (não perde o foco do campo) */
function resumo() {
  const tot = total();
  if (NV.pagAuto && NV.pag.length === 1) {
    NV.pag[0].valor = tot;
    const el = $('pg-valor-0');
    if (el && document.activeElement !== el) el.value = inputNum(tot);
  }
  $('nv-total') && ($('nv-total').textContent = brl(tot));
  $('nv-desc-val') && ($('nv-desc-val').textContent = brl(desconto()));
  const db = $('nv-desc-bar'); const dv = desconto();
  if (db) db.innerHTML = dv > 0 ? `<span class="muted">Desconto aplicado</span><span style="color:var(--c1)">− ${brl(dv)}</span>` : '';
  NV.pag.forEach((p, idx) => {
    const el = $(`pg-liq-${idx}`); const f = forma(p.formaId);
    if (!el || !f) return;
    const tx = taxaDe(f.id, p.parcelas);
    el.textContent = f.tipo === 'credito_loja' ? 'Pago com crédito de embaixadora (não entra no caixa)'
      : tx > 0 ? `Taxa ${inputNum(tx)}% · você recebe ${brl(num(p.valor) * (1 - tx / 100))}` : '';
  });
  const el = $('nv-falta');
  if (NV.editId) {
    const f = r2(tot - NV.pagoAntes);
    if (el) el.innerHTML = `<div class="is" style="margin-bottom:6px">Já pago: ${brl(NV.pagoAntes)}${Math.abs(f) < 0.01 ? ' · venda quitada' : f > 0 ? ` · vai ficar faltando ${brl(f)}` : ` · <b style="color:var(--c5)">pago a mais ${brl(-f)}</b>`}</div>`;
    return;
  }
  const falta = r2(tot - pago());
  if (el) el.innerHTML = Math.abs(falta) < 0.01 ? ''
    : falta > 0 ? `<div class="warn">Falta receber ${brl(falta)}. A venda fica com saldo em aberto.</div>`
      : `<div class="warn" style="background:var(--c5bg);color:var(--c5)">O pagamento passa do total em ${brl(-falta)}.</div>`;
}

/* ============ ações da tela ============ */
nv.set = (campo, v, redesenhar = false) => {
  NV[campo] = v;
  if (campo === 'grupoId') NV.pctAutoGrupo = true;
  redesenhar ? render() : resumo();
};
nv.buscaProd = v => { NV.buscaProd = v; $('nv-prod-res').innerHTML = resultadosProduto(); };
nv.buscar = v => { NV.busca = v; $('nv-res').innerHTML = resultadosCliente(); };
nv.escolherCliente = id => { NV.cliente = S.clientes.find(c => c.id === id); NV.novoCliente = null; NV.endEdit = false; render(); };
nv.trocarCliente = () => { NV.cliente = null; NV.novoCliente = null; NV.busca = ''; NV.endEdit = false; render(); };
nv.editarEnd = () => { NV.endEdit = true; NV.endCli = Object.fromEntries(CAMPOS_END.map(k => [k, NV.cliente[k] || ''])); render(); setTimeout(() => $('ve-cep')?.focus(), 50); };
nv.desistir = () => { const id = NV.editId; CP.ir('vendas'); CP.vd.abrir(id); };
nv.novaCliente = () => {
  const b = NV.busca.trim();
  const ehFone = digitos(b).length >= 8;
  NV.novoCliente = { nome: ehFone ? '' : b, telefone: ehFone ? b : '', cidade: '', origem: '', comEnd: false };
  render();
  setTimeout(() => $(ehFone ? 'nc-nome' : (b ? 'nc-tel' : 'nc-nome'))?.focus(), 50);
};
nv.nc = (campo, v, redesenhar = false) => { NV.novoCliente[campo] = v; if (redesenhar) render(); };

let seq = 0;
nv.add = id => {
  const p = S.produtos.find(x => x.id === id);
  const ex = NV.itens.find(i => i.produto_id === id && !i.brinde);
  if (ex) ex.qtd++;
  else NV.itens.push({ key: 'k' + (++seq), produto_id: p.id, tipo: p.tipo, descricao: p.nome, colecao: p.colecao, qtd: 1, preco: Number(p.preco), brinde: false });
  NV.buscaProd = '';
  render();
  toast(`${p.nome} adicionado`);
};
nv.qtd = (key, d) => {
  const i = NV.itens.find(x => x.key === key);
  i.qtd += d;
  if (i.qtd <= 0) NV.itens = NV.itens.filter(x => x.key !== key);
  render();
};
nv.brinde = key => { const i = NV.itens.find(x => x.key === key); i.brinde = !i.brinde; render(); };
nv.novoProduto = () => {
  const cols = [...new Set(S.produtos.map(p => p.colecao).filter(Boolean))];
  abrirModal(`<h3>Novo produto<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Tipo</label><select id="np-tipo">${TIPOS_PRODUTO.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    <div class="field"><label>Nome / modelo</label><input id="np-nome" value="${esc(NV.buscaProd || '')}"></div>
    <div class="field"><label>Coleção</label><input id="np-col" list="np-cols" placeholder="Opcional"><datalist id="np-cols">${cols.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="r2">
      <div class="field"><label>Preço de venda (R$)</label><input id="np-preco" inputmode="decimal"></div>
      <div class="field"><label>Custo (R$)</label><input id="np-custo" inputmode="decimal" placeholder="Opcional"></div>
    </div>
    <div class="mact"><button class="btn-go" id="np-salvar" onclick="CP.nv.novoProdutoOk()">Salvar e adicionar à venda</button></div>`);
  setTimeout(() => $('np-nome').focus(), 50);
};
nv.novoProdutoOk = async () => {
  const o = { tipo: $('np-tipo').value, nome: $('np-nome').value.trim(), colecao: $('np-col').value.trim() || null, preco: r2(num($('np-preco').value)), ativo: true };
  const custo = r2(num($('np-custo').value));
  if (!o.nome) return toast('Informe o nome', true);
  if (!(o.preco > 0)) return toast('Informe o preço', true);
  $('np-salvar').disabled = true;
  const { data: p, error } = await sb.from('produtos').insert(o).select().single();
  if (error) { $('np-salvar').disabled = false; return toast(msgErro(error), true); }
  await sb.from('produto_custos').upsert({ produto_id: p.id, custo });
  p.custo = custo;
  S.produtos.push(p);
  S.produtos.sort((a, c) => ordemTipo(a.tipo) - ordemTipo(c.tipo) || a.nome.localeCompare(c.nome));
  fecharModal();
  nv.add(p.id);
};
nv.itemAvulso = () => {
  abrirModal(`<h3>Item avulso<button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="field"><label>Tipo</label><select id="av-tipo">${TIPOS_PRODUTO.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    <div class="field"><label>Descrição</label><input id="av-desc" placeholder="Ex.: Ajuste de barra"></div>
    <div class="field"><label>Preço (R$)</label><input id="av-preco" inputmode="decimal"></div>
    <div class="mact"><button class="btn-go" onclick="CP.nv.itemAvulsoOk()">Adicionar</button></div>`);
};
nv.itemAvulsoOk = () => {
  const desc = $('av-desc').value.trim(); const preco = num($('av-preco').value);
  if (!desc) return toast('Informe a descrição', true);
  NV.itens.push({ key: 'k' + (++seq), produto_id: null, tipo: $('av-tipo').value, descricao: desc, colecao: null, qtd: 1, preco, brinde: false });
  fecharModal(); render();
};

nv.acao = id => {
  NV.acaoId = id; NV.embaixadoraId = ''; NV.grupoId = ''; NV.pctAutoGrupo = true;
  const a = acaoSel();
  NV.modoDesc = 'pct'; NV.descValor = 0;
  NV.descPct = a?.desconto_padrao ? Number(a.desconto_padrao) : 0;
  render();
};
nv.pctRapido = p => { NV.modoDesc = 'pct'; NV.descPct = p; render(); };
nv.desc = v => {
  if (NV.modoDesc === 'pct') NV.descPct = Math.min(100, Math.max(0, num(v)));
  else NV.descValor = num(v);
  NV.pctAutoGrupo = false;
  resumo();
};
nv.canal = c => {
  NV.canal = c;
  if (c === 'online') { NV.retirado = false; }
  else { NV.freteCobrado = 0; NV.freteCusto = 0; NV.retirado = true; }
  render();
};

nv.pagForma = (idx, id) => { NV.pag[idx].formaId = id; NV.pag[idx].parcelas = 1; NV.pag[idx].embaixadoraId = ''; NV.pag[idx].contaId = contaSugerida(id); render(); };
nv.pagConta = (idx, id) => { NV.pag[idx].contaId = id; render(); };
nv.pagParc = (idx, v) => { NV.pag[idx].parcelas = Number(v); resumo(); };
nv.pagEmb = (idx, v) => { NV.pag[idx].embaixadoraId = v; };
nv.pagValor = (idx, v) => { NV.pag[idx].valor = num(v); NV.pagAuto = false; resumo(); };
nv.pagAdd = () => {
  NV.pagAuto = false;
  const falta = Math.max(0, r2(total() - pago()));
  NV.pag.push(novaLinhaPag(S.formas.find(f => f.ativo)?.id, falta));
  render();
};
nv.pagRemover = idx => { NV.pag.splice(idx, 1); render(); };

/* ============ salvar ============ */
nv.salvar = async () => {
  if (NV.salvando) return;
  guardarEndereco();
  const a = acaoSel();
  const ed = !!NV.editId;
  // validações
  if (!NV.cliente && !NV.novoCliente) return toast('Escolha ou cadastre a cliente', true);
  if (NV.novoCliente) {
    if (!NV.novoCliente.nome.trim()) return toast('Informe o nome da cliente', true);
    const d = digitos(NV.novoCliente.telefone);
    if (d && d.length < 10) return toast('Telefone incompleto: use DDD + número', true);
    const dup = d && S.clientes.find(c => digitos(c.telefone) === d);
    if (dup) {
      if (confirm(`Já existe a cliente ${dup.nome} com esse telefone. Usar o cadastro dela?`)) { NV.cliente = dup; NV.novoCliente = null; render(); }
      return;
    }
  }
  if (!NV.itens.length) return toast('Adicione pelo menos uma peça', true);
  if (a?.tipo === 'embaixadoras' && !NV.embaixadoraId) return toast('Escolha a embaixadora do cupom', true);
  if (a?.tipo === 'grupos' && !NV.grupoId) return toast('Escolha o grupo', true);
  for (const p of ed ? [] : NV.pag) {
    const f = forma(p.formaId);
    if (num(p.valor) > 0 && f?.tipo !== 'credito_loja' && !p.contaId) return toast(`Escolha em qual conta entrou o ${f?.nome || 'pagamento'}`, true);
    if (num(p.valor) > 0 && f?.tipo === 'credito_loja') {
      if (!p.embaixadoraId) return toast('Escolha de qual embaixadora é o crédito', true);
      const e = S.embaixadoras.find(x => x.id === p.embaixadoraId);
      if (num(p.valor) > Number(e.credito_saldo) + 0.009) return toast(`O saldo de ${e.nome} é ${brl(e.credito_saldo)}`, true);
    }
  }
  const tot = total(), pg = ed ? NV.pagoAntes : pago();
  if (ed) {
    if (pg > tot + 0.009 && !confirm(`Já foram pagos ${brl(pg)} e o novo total é ${brl(tot)}. A venda vai ficar com ${brl(pg - tot)} pago a mais. Salvar mesmo assim?`)) return;
  } else {
    if (pg > tot + 0.009) return toast('O pagamento passa do total da venda', true);
    if (tot - pg > 0.009 && !confirm(`Salvar com ${brl(tot - pg)} em aberto?`)) return;
  }
  const nc = NV.novoCliente;
  const endNovo = nc ? Object.fromEntries(CAMPOS_END.map(k => [k, String(nc[k] || '').trim()])) : {};
  if (nc) { endNovo.cep = digitos(endNovo.cep); endNovo.uf = endNovo.uf.toUpperCase(); if (!endNovo.cidade) endNovo.cidade = String(nc.cidade || '').trim(); }

  const payload = {
    data: NV.data,
    cliente_id: NV.cliente?.id || null,
    cliente_novo: nc ? { nome: nc.nome.trim(), telefone: digitos(nc.telefone), origem: nc.origem, ...endNovo } : undefined,
    canal: NV.canal,
    acao_id: NV.acaoId || null,
    embaixadora_id: a?.tipo === 'embaixadoras' ? NV.embaixadoraId : null,
    grupo_id: a?.tipo === 'grupos' ? NV.grupoId : null,
    desconto_pct: a && NV.modoDesc === 'pct' ? num(NV.descPct) : 0,
    desconto_valor: a && NV.modoDesc === 'valor' ? r2(num(NV.descValor)) : 0,
    frete_cobrado: frete(),
    frete_custo: NV.canal === 'online' ? r2(num(NV.freteCusto)) : 0,
    embalagem_custo: 0,
    retirado: NV.retirado,
    obs: NV.obs.trim(),
    itens: NV.itens.map(i => ({ id: i.id || undefined, produto_id: i.produto_id, tipo: i.tipo, descricao: i.brinde ? `${i.descricao} (brinde)` : i.descricao, colecao: i.colecao, qtd: i.qtd, preco_unit: i.brinde ? 0 : i.preco })),
    pagamentos: ed ? undefined : NV.pag.filter(p => num(p.valor) > 0).map(p => ({ forma_id: p.formaId, parcelas: p.parcelas, valor: r2(num(p.valor)), embaixadora_id: p.embaixadoraId || null, conta_id: forma(p.formaId)?.tipo === 'credito_loja' ? null : p.contaId, data: NV.data })),
  };
  if (ed) payload.id = NV.editId;
  NV.salvando = true; $('nv-salvar').disabled = true; $('nv-salvar').textContent = 'Salvando…';
  try {
    // endereço novo ou alterado de cliente já cadastrada
    if (NV.endEdit && NV.cliente) {
      const { error: e1 } = await sb.from('clientes').update(lerEnderecoDe(NV.endCli)).eq('id', NV.cliente.id);
      if (e1) throw e1;
    }
    const { data, error } = await sb.rpc(ed ? 'editar_venda' : 'registrar_venda', { p: payload });
    if (error) throw error;
    (payload.pagamentos || []).forEach(p => lembrarConta(p.forma_id, p.conta_id));
    if (NV.novoCliente || NV.endEdit) {
      const { data: novas } = await sb.from('clientes').select('*').order('nome').range(0, 9999);
      if (novas) S.clientes = novas;
    }
    if (ed || payload.embaixadora_id || payload.grupo_id || payload.pagamentos.some(p => p.embaixadora_id)) await recarregarEmbGrupos();
    if (ed) { toast(`Venda #${data.numero} atualizada`); CP.ir('vendas'); CP.vd.abrir(NV.editId); return; }
    vendaSalva(data.numero, tot, pg);
  } catch (e) {
    toast(msgErro(e), true);
    NV.salvando = false; $('nv-salvar').disabled = false; $('nv-salvar').textContent = ed ? 'Salvar alterações' : 'Salvar venda';
  }
};

function lerEnderecoDe(o) {
  const r = Object.fromEntries(CAMPOS_END.map(k => [k, String(o[k] || '').trim() || null]));
  if (r.cep) r.cep = digitos(r.cep) || null;
  if (r.uf) r.uf = r.uf.toUpperCase();
  return r;
}

/* ============ editar venda existente ============ */
export async function telaEditarVenda(id) {
  $('view').innerHTML = '<div class="loading">Carregando…</div>';
  const [{ data: v, error }, { data: itens }] = await Promise.all([
    sb.from('v_vendas').select('*').eq('id', id).single(),
    sb.from('venda_itens').select('*').eq('venda_id', id).order('id').range(0, 999),
  ]);
  if (error || !v) { toast('Venda não encontrada', true); return CP.ir('vendas'); }
  nova();
  const a = S.acoes.find(x => x.id === v.acao_id);
  Object.assign(NV, {
    editId: v.id, numero: v.numero, data: v.data, pagoAntes: Number(v.pago),
    cliente: S.clientes.find(c => c.id === v.cliente_id) || null,
    acaoId: v.acao_id || '', embaixadoraId: v.embaixadora_id || '', grupoId: v.grupo_id || '', pctAutoGrupo: false,
    modoDesc: Number(v.desconto_pct) > 0 || !Number(v.desconto_valor) ? 'pct' : 'valor',
    descPct: Number(v.desconto_pct), descValor: Number(v.desconto_valor),
    canal: v.canal, freteCobrado: Number(v.frete_cobrado), freteCusto: Number(v.frete_custo),
    retirado: v.retirado, obs: v.obs || '',
    grupoOrig: v.grupo_id || '', vestidosOrig: Number(v.vestidos) || 0,
    pag: [],
  });
  if (v.acao_id && !a) NV.acaoId = ''; // ação apagada
  NV.itens = (itens || []).map(i => {
    const brinde = Number(i.preco_unit) === 0 && / \(brinde\)$/.test(i.descricao);
    const prod = S.produtos.find(p => p.id === i.produto_id);
    return { key: 'k' + (++seq), id: i.id, produto_id: i.produto_id, tipo: i.tipo, descricao: brinde ? i.descricao.replace(/ \(brinde\)$/, '') : i.descricao,
      colecao: i.colecao, qtd: i.qtd, preco: brinde ? Number(prod?.preco || 0) : Number(i.preco_unit), brinde };
  });
  render();
}

function vendaSalva(numero, tot, pg) {
  $('view').innerHTML = `<div class="card" style="text-align:center;padding:28px 16px;margin-top:10px">
    <i class="ti ti-circle-check" style="font-size:52px;color:var(--c2)"></i>
    <div style="font-family:Lora,serif;font-size:22px;font-weight:600;margin:8px 0 4px">Venda #${numero} salva</div>
    <div class="is" style="font-size:14px">${brl(tot)}${tot - pg > 0.009 ? ` · ${brl(tot - pg)} em aberto` : ' · paga'}</div>
  </div>
  <div class="sec" style="display:grid;gap:8px">
    <button class="btn-go" onclick="CP.ir('nova')">Lançar outra venda</button>
    <button class="btn-sec" onclick="CP.ir('vendas')">Ver vendas</button>
  </div>`;
}
