export const $ = id => document.getElementById(id);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// aceita "1.234,56", "1234.56", "1234,5"
export const num = s => {
  if (typeof s === 'number') return s;
  s = String(s ?? '').trim().replace(/\s/g, '').replace('R$', '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};
export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
export const inputNum = v => (v === null || v === undefined || v === '') ? '' : String(v).replace('.', ',');

// datas sempre como texto AAAA-MM-DD (nunca new Date(texto))
export const hoje = () => new Date().toLocaleDateString('sv-SE');
export const dataBR = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
export const dataCurta = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const mesNome = ym => `${MESES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const somaMes = (ym, n) => {
  let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) + n;
  while (m > 12) { m -= 12; y++; }
  while (m < 1) { m += 12; y--; }
  return `${y}-${String(m).padStart(2, '0')}`;
};
export const fimMes = ym => {
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
  const d = new Date(y, m, 0).getDate();
  return `${ym}-${String(d).padStart(2, '0')}`;
};

export const digitos = s => String(s || '').replace(/\D/g, '');
export const fone = s => {
  const d = digitos(s);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return s || '';
};
export const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const label = (lista, v) => (lista.find(x => x[0] === v) || [v, v || ''])[1];

let tt;
export function toast(msg, erro = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast on' + (erro ? ' err' : '');
  clearTimeout(tt);
  tt = setTimeout(() => { t.className = 'toast' + (erro ? ' err' : ''); }, erro ? 4500 : 2200);
}

export function abrirModal(html) {
  $('modal-box').innerHTML = html;
  $('modal').classList.add('on');
}
export function fecharModal() {
  $('modal').classList.remove('on');
  $('modal-box').innerHTML = '';
}

const TRADUZ = [
  [/duplicate key.*clientes_telefone/i, 'Já existe uma cliente com esse telefone.'],
  [/duplicate key/i, 'Esse registro já existe.'],
  [/row-level security/i, 'Você não tem permissão para fazer isso.'],
  [/Failed to fetch|NetworkError/i, 'Sem conexão com a internet. Tente de novo.'],
  [/Invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/User already registered/i, 'Esse e-mail já tem cadastro. Use "Entrar".'],
  [/Password should be at least/i, 'A senha precisa ter pelo menos 6 caracteres.'],
];
export function msgErro(e) {
  const m = e?.message || String(e);
  for (const [re, txt] of TRADUZ) if (re.test(m)) return txt;
  return m;
}

// executa uma consulta do Supabase e mostra o erro, se houver
export async function q(p) {
  const { data, error } = await p;
  if (error) { toast(msgErro(error), true); throw error; }
  return data;
}

export const sw = on => `<span class="sw${on ? ' on' : ''}"></span>`;
