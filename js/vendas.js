import { sb, CANAIS } from './config.js?v=31';
import { $, esc, brl, num, r2, inputNum, hoje, dataBR, dataCurta, mesNome, somaMes, fimMes, fone, semAcento, digitos, label, toast, q, abrirModal, fecharModal, sw } from './ui.js?v=31';
import { S, CP, isAdmin, taxaDe, recarregarEmbGrupos, contaSugerida, lembrarConta, contaNome } from './state.js?v=31';
import { enderecoTexto } from './clientes.js?v=31';

const vd = (CP.vd = {});
const F = { mes: hoje().slice(0, 7), filtro: 'mes', busca: '' };
let LISTA = [];

export async function telaVendas() {
  $('view').innerHTML = `<div class="page-title">Vendas</div>
    <div class="tabs">
      <button class="chip sm ${F.filtro === 'mes' ? 'on' : ''}" onclick="CP.vd.filtro('mes')">Por mês</button>
      <button class="chip sm ${F.filtro === 'aberto' ? 'on' : ''}" onclick="CP.vd.filtro('aberto')">Com saldo em aberto</button>
      <button class="chip sm ${F.filtro === 'retirar' ? 'on' : ''}" onclick="CP.vd.filtro('retirar')">A retirar / enviar</button>
    </div>
    ${F.filtro === 'mes' ? `<div class="sec" style="display:flex;align-items:center;justify-content:center;gap:14px;margin-bottom:10px">
      <button class="iconbtn" onclick="CP.vd.mes(-1)"><i class="ti ti-chevron-left"></i></button>
      <b style="font-family:Lora,serif;font-size:16px;min-width:150px;text-align:center;text-transform:capitalize">${mesNome(F.mes)}</b>
      <button class="iconbtn" onclick="CP.vd.mes(1)"><i class="ti ti-chevron-right"></i></button></div>` : ''}
    <div id="vd-metricas"></div>
    <div class="sec" style="margin-bottom:10px"><input class="inp" placeholder="Buscar cliente ou nº da venda" value="${esc(F.busca)}" oninput="CP.vd.buscar(this.value)"></div>
    <div class="card" id="vd-lista"><div class="loading">Carregando…</div></div>`;
  let qry = sb.from('v_vendas').select('*').order('data', { ascending: false }).order('numero', { ascending: false }).range(0, 9999);
  if (F.filtro === 'mes') qry = qry.gte('data', F.mes + '-01').lte('data', fimMes(F.mes));
  if (F.filtro === 'aberto') qry = qry.in('status_pagamento', ['parcial', 'pendente']);
  if (F.filtro === 'retirar') qry = qry.eq('retirado', false).eq('cancelada', false);
  LISTA = await q(qry);
  metricas();
  lista();
}

function metricas() {
  const ok = LISTA.filter(v => !v.cancelada);
  const tot = ok.reduce((s, v) => s + Number(v.total), 0);
  const clientes = new Set(ok.map(v => v.cliente_id)).size;
  const saldo = ok.reduce((s, v) => s + Math.max(0, Number(v.saldo)), 0);
  $('vd-metricas').innerHTML = F.filtro === 'mes'
    ? `<div class="metrics">
        <div class="metric mp"><div class="ml">Faturado</div><div class="mv">${brl(tot)}</div></div>
        <div class="metric mb"><div class="ml">Clientes</div><div class="mv">${clientes}</div></div>
        <div class="metric mg"><div class="ml">Ticket médio</div><div class="mv">${brl(clientes ? tot / clientes : 0)}</div></div></div>`
    : F.filtro === 'aberto' ? `<div class="metrics" style="grid-template-columns:1fr 1fr">
        <div class="metric mp"><div class="ml">Vendas</div><div class="mv">${ok.length}</div></div>
        <div class="metric mb"><div class="ml">A receber</div><div class="mv">${brl(saldo)}</div></div></div>` : '';
}

function badgeStatus(v) {
  if (v.cancelada) return '<span class="badge bgr">cancelada</span>';
  const b = v.status_pagamento === 'pago' ? '<span class="badge bg">paga</span>'
    : v.status_pagamento === 'parcial' ? '<span class="badge ba">parcial</span>' : '<span class="badge br">a pagar</span>';
  return b + (v.retirado ? '' : ' <span class="badge bb">a retirar</span>');
}

function lista() {
  const b = F.busca.trim(), t = semAcento(b), d = digitos(b);
  const l = !b ? LISTA : LISTA.filter(v => semAcento(v.cliente_nome).includes(t) || String(v.numero) === b || (d.length >= 3 && digitos(v.cliente_telefone).includes(d)));
  $('vd-lista').innerHTML = l.length ? l.map(v => `<div class="item click" onclick="CP.vd.abrir('${v.id}')">
      <div class="im"><div class="in">${esc(v.cliente_nome || 'Sem cliente')}</div>
        <div class="is">#${v.numero} · ${dataCurta(v.data)} · ${v.pecas} peça${v.pecas == 1 ? '' : 's'}${v.acao_nome ? ' · ' + esc(v.acao_nome) : ''}</div>
        <div style="margin-top:4px">${badgeStatus(v)}</div></div>
      <div class="iv">${brl(v.total)}${Number(v.saldo) > 0.009 && !v.cancelada ? `<div class="is" style="color:var(--c4)">falta ${brl(v.saldo)}</div>` : ''}</div>
    </div>`).join('') : `<div class="empty">Nenhuma venda aqui.</div>`;
}

vd.filtro = f => { F.filtro = f; telaVendas(); };
vd.irFiltro = f => { F.filtro = f; F.busca = ''; CP.ir('vendas'); };
vd.mes = n => { F.mes = somaMes(F.mes, n); telaVendas(); };
vd.buscar = v => { F.busca = v; lista(); };

/* ============ detalhe da venda ============ */
vd.abrir = async id => {
  const [v, itens, pags, mg] = await Promise.all([
    q(sb.from('v_vendas').select('*').eq('id', id).single()),
    q(sb.from('venda_itens').select('*').eq('venda_id', id).range(0, 999)),
    q(sb.from('pagamentos').select('*').eq('venda_id', id).order('data').range(0, 999)),
    isAdmin() ? q(sb.from('v_vendas_margem').select('*').eq('id', id).maybeSingle()) : Promise.resolve(null),
  ]);
  const custo = mg ? Number(mg.custo_pecas) + Number(mg.custo_envio) : 0;
  const liquido = Number(v.liquido);
  abrirModal(`<h3>Venda #${v.numero} <button class="iconbtn x" onclick="CP.fecharModal()"><i class="ti ti-x"></i></button></h3>
    <div class="card" style="margin:0 0 10px">
      <div class="in click" style="font-size:16px;cursor:pointer;color:var(--c1)" onclick="CP.cl.historico('${v.cliente_id}','${v.id}')">${esc(v.cliente_nome)} <i class="ti ti-chevron-right" style="font-size:14px"></i></div>
      <div class="is">${esc(fone(v.cliente_telefone))}</div>
      <div class="is" style="margin-top:6px">${dataBR(v.data)} · ${label(CANAIS, v.canal)} · vendida por ${esc(v.vendedor_email)}</div>
      <div style="margin-top:8px">${badgeStatus(v)}</div>
      ${v.obs ? `<div class="is" style="margin-top:8px">Obs.: ${esc(v.obs)}</div>` : ''}
      ${v.canal === 'online' ? (() => { const c = S.clientes.find(x => x.id === v.cliente_id); const t = enderecoTexto(c); return t ? `<div class="info" style="white-space:pre-line;margin:10px 0 0"><b>Enviar para:</b>\n${esc(t)}</div>` : `<div class="warn" style="margin:10px 0 0">Cliente sem endereço de envio cadastrado.</div>`; })() : ''}
    </div>
    <div class="card" style="margin:0 0 10px">
      <div class="card-title">Peças</div>
      ${itens.map(i => `<div class="row"><span>${i.qtd}× ${esc(i.descricao)}</span><span>${brl(i.qtd * i.preco_unit)}</span></div>`).join('')}
      <div class="row" style="border-top:1px solid var(--border);margin-top:6px;padding-top:8px"><span class="muted">Subtotal</span><span>${brl(v.subtotal)}</span></div>
      ${Number(v.desconto_valor) > 0 ? `<div class="row"><span class="muted">Desconto${Number(v.desconto_pct) > 0 ? ` ${inputNum(v.desconto_pct)}%` : ''} · ${esc(v.acao_nome || '')}${v.embaixadora_nome ? ` (${esc(v.embaixadora_nome)})` : ''}${v.grupo_nome ? ` (${esc(v.grupo_nome)})` : ''}</span><span>− ${brl(v.desconto_valor)}</span></div>` : ''}
      ${Number(v.frete_cobrado) > 0 ? `<div class="row"><span class="muted">Frete cobrado</span><span>${brl(v.frete_cobrado)}</span></div>` : ''}
      <div class="row tot"><span>Total</span><span>${brl(v.total)}</span></div>
    </div>
    <div class="card" style="margin:0 0 10px">
      <div class="card-title">Pagamentos <span class="right">${Number(v.saldo) > 0.009 ? `falta <b style="color:var(--c4)">${brl(v.saldo)}</b>` : ''}</span></div>
      ${pags.length ? pags.map(p => `<div class="item"><div class="im"><div class="in">${esc(p.forma_nome)}${p.parcelas > 1 ? ` ${p.parcelas}x` : ''}</div>
        <div class="is">${dataBR(p.data)}${p.forma_tipo === 'credito_loja' ? '' : ` · taxa ${brl(p.taxa_valor)} (${inputNum(p.taxa_pct)}%${p.taxa_manual ? ', ajustada' : ''}) · recebe ${brl(p.valor_liquido)}`}
          ${isAdmin() && p.forma_tipo !== 'credito_loja' ? ` · <button class="btn-link" style="padding:0;font-size:12px" onclick="CP.vd.taxa('${p.id}','${v.id}',${p.valor},${p.taxa_valor},${p.taxa_manual})">ajustar taxa</button>` : ''}</div>
        ${p.forma_tipo === 'credito_loja' ? '' : isAdmin()
          ? `<select class="inp" style="margin-top:6px;padding:7px 10px;font-size:14px" onchange="CP.vd.trocarConta('${p.id}','${v.id}',this.value)"><option value="">⚠ Sem conta: escolha onde entrou</option>${S.contas.map(c => `<option value="${c.id}" ${p.conta_id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`
          : `<div class="is">${p.conta_id ? 'Entrou em ' + esc(contaNome(p.conta_id)) : 'Sem conta'}</div>`}</div>
        <div class="iv">${brl(p.valor)}</div>
        ${isAdmin() ? `<button class="delbtn" onclick="CP.vd.apagarPag('${p.id}','${v.id}')"><i class="ti ti-trash"></i></button>` : ''}</div>`).join('') : '<div class="empty" style="padding:8px">Nenhum pagamento ainda.</div>'}
      ${!v.cancelada && Number(v.saldo) > 0.009 ? `<button class="btn-sec" style="margin-top:8px" onclick="CP.vd.novoPag('${v.id}',${v.saldo})"><i class="ti ti-cash"></i> Registrar pagamento</button>` : ''}
    </div>
    ${isAdmin() && mg ? `<div class="card" style="margin:0 0 10px">
      <div class="card-title">Resultado da venda</div>
      <div class="row"><span class="muted">Recebido líquido (após taxas)</span><span>${brl(liquido)}</span></div>
      <div class="row"><span class="muted">Custo das peças</span><span>− ${brl(mg.custo_pecas)}</span></div>
      ${Number(mg.custo_envio) > 0 ? `<div class="row"><span class="muted">Frete pago</span><span>− ${brl(mg.custo_envio)}</span></div>` : ''}
      <div class="row tot" style="font-size:16px"><span>Margem antes de impostos</span><span>${brl(liquido - custo)}</span></div>
    </div>` : ''}
    ${!v.cancelada ? `<div class="card" style="margin:0 0 10px"><div class="toggle" onclick="CP.vd.retirado('${v.id}',${!v.retirado})"><span>${v.canal === 'online' ? 'Pedido enviado' : 'Cliente já levou as peças'}</span>${sw(v.retirado)}</div></div>` : ''}
    ${isAdmin() ? `<div class="mact">
      ${!v.cancelada ? `<button class="btn-go" onclick="CP.vd.editar('${v.id}')"><i class="ti ti-pencil"></i> Editar venda</button>` : ''}
      <button class="btn-sec" onclick="CP.vd.cancelar('${v.id}',${!v.cancelada})">${v.cancelada ? 'Reativar venda' : 'Cancelar venda'}</button>
      <button class="btn-danger" onclick="CP.vd.excluir('${v.id}',${v.numero})">Excluir venda</button></div>` : ''}`);
};

vd.editar = id => { fecharModal(); CP.ir('nova', id); };
vd.taxa = (pagId, vendaId, valor, taxa, manual) => {
  abrirModal(`<h3>Taxa deste pagamento<button class="iconbtn x" onclick="CP.vd.abrir('${vendaId}')"><i class="ti ti-arrow-left"></i></button></h3>
    <div class="info">Use quando a InfinitePay cobrou um valor diferente do calculado pela tabela. Digite a taxa exata que aparece no app para esta venda.</div>
    <div class="row"><span class="muted">Valor pago pela cliente</span><b>${brl(valor)}</b></div>
    <div class="field" style="margin-top:8px"><label>Taxa cobrada (R$)</label><input id="tx-valor" inputmode="decimal" value="${inputNum(taxa)}"></div>
    <div class="mact"><button class="btn-go" onclick="CP.vd.taxaOk('${pagId}','${vendaId}')">Salvar taxa</button>
    ${manual ? `<button class="btn-sec" onclick="CP.vd.taxaTabela('${pagId}','${vendaId}')">Voltar para a taxa da tabela</button>` : ''}</div>`);
};
vd.taxaOk = async (pagId, vendaId) => {
  await q(sb.from('pagamentos').update({ taxa_manual: true, taxa_valor: r2(num($('tx-valor').value)) }).eq('id', pagId));
  toast('Taxa ajustada'); vd.abrir(vendaId);
};
vd.taxaTabela = async (pagId, vendaId) => {
  await q(sb.from('pagamentos').update({ taxa_manual: false }).eq('id', pagId));
  toast('Taxa da tabela aplicada'); vd.abrir(vendaId);
};
vd.trocarConta = async (pagId, vendaId, contaId) => {
  if (!contaId) return;
  await q(sb.from('pagamentos').update({ conta_id: contaId }).eq('id', pagId));
  toast('Conta do pagamento atualizada');
};
vd.novoPag = (vendaId, saldo) => {
  const formas = S.formas.filter(f => f.ativo && f.tipo !== 'credito_loja');
  abrirModal(`<h3>Registrar pagamento<button class="iconbtn x" onclick="CP.vd.abrir('${vendaId}')"><i class="ti ti-arrow-left"></i></button></h3>
    <div class="field"><label>Forma</label><select id="np-forma" onchange="CP.vd.npParc()">${formas.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join('')}</select></div>
    <div class="r2">
      <div class="field"><label>Valor</label><input id="np-valor" inputmode="decimal" value="${inputNum(r2(saldo))}"></div>
      <div class="field" id="np-parc-wrap"></div>
    </div>
    <div class="field"><label>Data</label><input id="np-data" type="date" value="${hoje()}"></div>
    <div class="field"><label>Recebido em</label><select id="np-conta"><option value="">Escolha a conta…</option>${S.contas.filter(c => c.ativo).map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></div>
    <div class="mact"><button class="btn-go" onclick="CP.vd.npSalvar('${vendaId}',${saldo})">Salvar pagamento</button></div>`);
  vd.npParc();
};
vd.npParc = () => {
  const f = S.formas.find(x => x.id === $('np-forma').value);
  if ($('np-conta')) $('np-conta').value = contaSugerida(f.id);
  $('np-parc-wrap').innerHTML = f.max_parcelas > 1 ? `<label>Parcelas</label><select id="np-parc">${Array.from({ length: f.max_parcelas }, (_, i) => i + 1).map(n => `<option value="${n}">${n}x (taxa ${inputNum(taxaDe(f.id, n))}%)</option>`).join('')}</select>` : '';
};
vd.npSalvar = async (vendaId, saldo) => {
  const valor = r2(num($('np-valor').value));
  if (valor <= 0) return toast('Informe o valor', true);
  if (valor > saldo + 0.009) return toast(`O saldo da venda é ${brl(saldo)}`, true);
  const conta = $('np-conta').value;
  if (!conta) return toast('Escolha em qual conta entrou', true);
  await q(sb.from('pagamentos').insert({ venda_id: vendaId, forma_id: $('np-forma').value, parcelas: Number($('np-parc')?.value || 1), valor, data: $('np-data').value, conta_id: conta }));
  lembrarConta($('np-forma').value, conta);
  toast('Pagamento registrado');
  await vd.abrir(vendaId);
  if (S.tela === 'vendas') telaVendas();
};
vd.apagarPag = async (pagId, vendaId) => {
  if (!confirm('Excluir este pagamento? As entradas dele no financeiro também saem.')) return;
  await q(sb.from('pagamentos').delete().eq('id', pagId));
  await recarregarEmbGrupos();
  toast('Pagamento excluído');
  await vd.abrir(vendaId);
  if (S.tela === 'vendas') telaVendas();
};
vd.retirado = async (id, valor) => {
  await q(sb.from('vendas').update({ retirado: valor }).eq('id', id));
  await vd.abrir(id);
  if (S.tela === 'vendas') telaVendas();
};
vd.cancelar = async (id, cancelar) => {
  if (cancelar && !confirm('Cancelar esta venda? Ela sai dos relatórios e as entradas no financeiro ficam canceladas.')) return;
  await q(sb.from('vendas').update({ cancelada: cancelar }).eq('id', id));
  await recarregarEmbGrupos();
  toast(cancelar ? 'Venda cancelada' : 'Venda reativada');
  await vd.abrir(id);
  if (S.tela === 'vendas') telaVendas();
};
vd.excluir = async (id, numero) => {
  if (!confirm(`Excluir de vez a venda #${numero}? Isso não pode ser desfeito. Para manter o histórico, prefira "Cancelar venda".`)) return;
  await q(sb.from('vendas').delete().eq('id', id));
  await recarregarEmbGrupos();
  fecharModal();
  toast('Venda excluída');
  if (S.tela === 'vendas') telaVendas();
};
