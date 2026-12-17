import { sb, META_ANO, META_CLIENTES_MES, TICKET_META } from './config.js?v=11';
import { $, brl, hoje, mesNome, q } from './ui.js?v=11';
import { S, isAdmin } from './state.js?v=11';

export async function telaInicio() {
  const h = hoje(), ano = h.slice(0, 4), mes = h.slice(0, 7);
  $('view').innerHTML = `
    <button class="big-new" onclick="CP.ir('nova')"><i class="ti ti-circle-plus"></i><div><div class="t">Nova venda</div><div class="s">Cliente, peças, desconto e pagamento</div></div></button>
    <div id="ini-corpo"><div class="loading">Carregando…</div></div>`;
  const vendas = await q(sb.from('v_vendas').select('id,data,total,saldo,cliente_id,cancelada,retirado,status_pagamento')
    .gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).range(0, 9999));
  const abertas = await q(sb.from('v_vendas').select('id,saldo,retirado,cancelada,status_pagamento').eq('cancelada', false)
    .or('status_pagamento.in.(parcial,pendente),retirado.eq.false').range(0, 9999));

  const ok = vendas.filter(v => !v.cancelada);
  const doDia = ok.filter(v => v.data === h);
  const doMes = ok.filter(v => v.data.startsWith(mes));
  const soma = l => l.reduce((s, v) => s + Number(v.total), 0);
  const clientes = l => new Set(l.map(v => v.cliente_id)).size;
  const fatMes = soma(doMes), cliMes = clientes(doMes);
  const fatAno = soma(ok);
  const aReceber = abertas.filter(v => v.status_pagamento !== 'pago');
  const aRetirar = abertas.filter(v => !v.retirado);

  const metaAno = META_ANO[ano];
  const metaCli = META_CLIENTES_MES[mes];
  const pct = (a, b) => Math.min(100, b ? Math.round(a / b * 100) : 0);

  $('ini-corpo').innerHTML = `
    <div class="card">
      <div class="card-title"><i class="ti ti-calendar"></i> Hoje</div>
      <div class="row"><span class="muted">${doDia.length} venda${doDia.length === 1 ? '' : 's'}</span><b>${brl(soma(doDia))}</b></div>
    </div>
    <div class="card">
      <div class="card-title" style="text-transform:none;letter-spacing:0;font-size:13px"><i class="ti ti-chart-bar"></i> ${mesNome(mes)}</div>
      <div class="metrics" style="margin:0">
        <div class="metric mp"><div class="ml">Faturado</div><div class="mv">${brl(fatMes)}</div></div>
        <div class="metric mb"><div class="ml">Clientes</div><div class="mv">${cliMes}</div></div>
        <div class="metric mg"><div class="ml">Ticket médio</div><div class="mv">${brl(cliMes ? fatMes / cliMes : 0)}</div></div>
      </div>
      ${isAdmin() && metaCli ? `<div class="is" style="margin-top:12px">Meta do mês: ${metaCli} clientes · ${brl(metaCli * TICKET_META)}</div>
        <div class="prog"><div class="pf" style="width:${pct(cliMes, metaCli)}%"></div></div>
        <div class="is" style="margin-top:4px">${cliMes} de ${metaCli} clientes (${pct(cliMes, metaCli)}%)</div>` : ''}
    </div>
    ${isAdmin() && metaAno ? `<div class="card">
      <div class="card-title"><i class="ti ti-target"></i> Meta ${ano} <span class="right">${brl(fatAno)} de ${brl(metaAno)}</span></div>
      <div class="prog"><div class="pf" style="width:${pct(fatAno, metaAno)}%"></div></div>
      <div class="is" style="margin-top:6px">${pct(fatAno, metaAno)}% da meta · ${clientes(ok)} clientes no ano</div>
    </div>` : ''}
    <div class="card">
      <div class="item click" onclick="CP.vd.irFiltro('aberto')"><div class="im"><div class="in">Saldo a receber</div><div class="is">${aReceber.length} venda${aReceber.length === 1 ? '' : 's'} com pagamento em aberto</div></div><div class="iv">${brl(aReceber.reduce((s, v) => s + Number(v.saldo), 0))}</div></div>
      <div class="item click" onclick="CP.vd.irFiltro('retirar')"><div class="im"><div class="in">A retirar ou enviar</div><div class="is">Peças vendidas que ainda não saíram</div></div><div class="iv">${aRetirar.length}</div></div>
    </div>`;
}
