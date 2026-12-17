import { sb, CANAIS, ORIGENS_CLIENTE } from './config.js?v=18';
import { $, esc, brl, dataBR, dataCurta, fone, digitos, label, q, abrirModal } from './ui.js?v=18';
import { S, CP, isAdmin } from './state.js?v=18';

const cl = (CP.cl = {});

/* ============ endereço (opcional) ============ */
export const CAMPOS_END = ['cep', 'endereco', 'numero', 'complemento', 'bairro', 'cidade', 'uf'];

// campos do endereço; prefixo separa os ids quando há mais de um formulário na tela
export function camposEndereco(c = {}, px = 'en') {
  const v = k => esc(c[k] || '');
  return `<div class="r2">
      <div class="field"><label>CEP</label><input id="${px}-cep" inputmode="numeric" value="${v('cep')}" placeholder="Preenche o resto sozinho" oninput="CP.cl.cep('${px}',this.value)"></div>
      <div class="field"><label>Cidade</label><input id="${px}-cidade" value="${v('cidade')}"></div>
    </div>
    <div class="field"><label>Rua</label><input id="${px}-endereco" value="${v('endereco')}"></div>
    <div class="r2">
      <div class="field"><label>Número</label><input id="${px}-numero" value="${v('numero')}"></div>
      <div class="field"><label>Complemento</label><input id="${px}-complemento" value="${v('complemento')}" placeholder="Apto, casa…"></div>
    </div>
    <div class="r2">
      <div class="field"><label>Bairro</label><input id="${px}-bairro" value="${v('bairro')}"></div>
      <div class="field"><label>UF</label><input id="${px}-uf" value="${v('uf')}" maxlength="2" style="text-transform:uppercase"></div>
    </div>`;
}

export function lerEndereco(px = 'en') {
  const o = {};
  CAMPOS_END.forEach(k => {
    const el = $(`${px}-${k}`);
    if (!el) return;
    let val = el.value.trim();
    if (k === 'cep') val = digitos(val);
    if (k === 'uf') val = val.toUpperCase();
    o[k] = val || null;
  });
  return o;
}

export const temEndereco = c => !!(c && (c.endereco || c.cep));
export function enderecoTexto(c) {
  if (!temEndereco(c)) return '';
  const l1 = [c.endereco, c.numero].filter(Boolean).join(', ') + (c.complemento ? ` · ${c.complemento}` : '');
  const l2 = [c.bairro, [c.cidade, c.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ');
  const cep = c.cep ? `CEP ${c.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')}` : '';
  return [l1, l2, cep].filter(Boolean).join('\n');
}

// busca o CEP nos Correios (ViaCEP) e preenche rua, bairro, cidade e UF
let ultimoCep = '';
cl.cep = async (px, valor) => {
  const d = digitos(valor);
  if (d.length !== 8 || d === ultimoCep) return;
  ultimoCep = d;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
    const j = await r.json();
    if (j.erro) return;
    const pos = { endereco: j.logradouro, bairro: j.bairro, cidade: j.localidade, uf: j.uf };
    Object.entries(pos).forEach(([k, v]) => { const el = $(`${px}-${k}`); if (el && v && !el.value.trim()) el.value = v; });
    $(`${px}-numero`)?.focus();
  } catch (e) { /* sem internet ou CEP fora do ar: preenche à mão */ }
};

/* ============ histórico da cliente ============ */
cl.historico = async (id, voltarVenda = '') => {
  abrirModal('<div class="loading">Carregando…</div>');
  const c = S.clientes.find(x => x.id === id) || (await q(sb.from('clientes').select('*').eq('id', id).single()));
  const vendas = await q(sb.from('v_vendas').select('id,numero,data,total,saldo,pecas,vestidos,canal,acao_nome,cancelada,status_pagamento')
    .eq('cliente_id', id).order('data', { ascending: false }).range(0, 999));
  const ok = vendas.filter(v => !v.cancelada);
  const total = ok.reduce((s, v) => s + Number(v.total), 0);
  const emAberto = ok.reduce((s, v) => s + Math.max(0, Number(v.saldo)), 0);
  const vestidos = ok.reduce((s, v) => s + Number(v.vestidos || 0), 0);
  const end = enderecoTexto(c);
  const wa = digitos(c.telefone);
  abrirModal(`<h3>${esc(c.nome)}<button class="iconbtn x" onclick="${voltarVenda ? `CP.vd.abrir('${voltarVenda}')` : 'CP.fecharModal()'}"><i class="ti ti-${voltarVenda ? 'arrow-left' : 'x'}"></i></button></h3>
    <div class="card" style="margin:0 0 10px">
      ${wa ? `<div class="row"><span>${esc(fone(c.telefone))}</span><a class="btn-link" href="https://wa.me/55${wa}" target="_blank" rel="noopener">WhatsApp</a></div>` : '<div class="is">Sem telefone</div>'}
      ${end ? `<div class="is" style="margin-top:6px;white-space:pre-line">${esc(end)}</div>` : (c.cidade ? `<div class="is" style="margin-top:6px">${esc(c.cidade)}</div>` : '')}
      ${c.origem ? `<div class="is" style="margin-top:6px">Conheceu por: ${label(ORIGENS_CLIENTE, c.origem)}</div>` : ''}
      ${c.obs ? `<div class="is" style="margin-top:6px">Obs.: ${esc(c.obs)}</div>` : ''}
    </div>
    <div class="metrics" style="margin:0 0 10px;padding:0">
      <div class="metric mp"><div class="ml">Comprou</div><div class="mv">${brl(total)}</div></div>
      <div class="metric mb"><div class="ml">Compras</div><div class="mv">${ok.length}</div></div>
      <div class="metric mg"><div class="ml">Ticket</div><div class="mv">${brl(ok.length ? total / ok.length : 0)}</div></div>
    </div>
    ${ok.length ? `<div class="is" style="margin-bottom:10px">${vestidos} vestido${vestidos === 1 ? '' : 's'} · primeira compra ${dataBR(ok[ok.length - 1].data)} · última ${dataBR(ok[0].data)}${emAberto > 0.009 ? ` · <b style="color:var(--c4)">${brl(emAberto)} em aberto</b>` : ''}</div>` : ''}
    <div class="card" style="margin:0 0 10px"><div class="card-title">Compras</div>
      ${vendas.length ? vendas.map(v => `<div class="item click" onclick="CP.vd.abrir('${v.id}')"><div class="im">
        <div class="in">#${v.numero} · ${dataCurta(v.data)}/${v.data.slice(2, 4)}</div>
        <div class="is">${v.pecas} peça${v.pecas == 1 ? '' : 's'} · ${label(CANAIS, v.canal)}${v.acao_nome ? ' · ' + esc(v.acao_nome) : ''}${v.cancelada ? ' · <span class="badge bgr">cancelada</span>' : Number(v.saldo) > 0.009 ? ` · <span class="badge ba">falta ${brl(v.saldo)}</span>` : ''}</div></div>
        <div class="iv">${brl(v.total)}</div></div>`).join('') : `<div class="empty" style="padding:8px">${isAdmin() ? 'Nenhuma compra ainda.' : 'Nenhuma venda sua para esta cliente.'}</div>`}
    </div>
    ${isAdmin() ? `<div class="mact"><button class="btn-sec" onclick="CP.cd.cli('${id}')"><i class="ti ti-pencil"></i> Editar cadastro</button></div>` : ''}`);
};
