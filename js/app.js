import { sb } from './config.js?v=31';
import { $, esc, toast, msgErro, fecharModal } from './ui.js?v=31';
import { S, CP, isAdmin, carregarCadastros, podeMarketing } from './state.js?v=31';
import { telaInicio } from './inicio.js?v=31';
import { telaNova } from './nova.js?v=31';
import { telaVendas } from './vendas.js?v=31';
import { telaCadastros } from './cadastros.js?v=31';
import { telaFinanceiro } from './financeiro.js?v=31';
import { telaMarketing } from './marketing.js?v=31';

const TELAS = { inicio: telaInicio, nova: telaNova, vendas: telaVendas, financeiro: telaFinanceiro, marketing: telaMarketing, cadastros: telaCadastros };

/* ============ navegação ============ */
export function ir(tela, ...args) {
  if (tela === 'marketing' && !podeMarketing()) tela = 'inicio';
  if (['financeiro', 'cadastros'].includes(tela) && !isAdmin()) tela = 'inicio';
  S.tela = tela;
  document.body.classList.toggle('largo', tela === 'marketing');
  desenharNav();
  $('scroll').scrollTop = 0;
  return TELAS[tela](...args);
}
CP.ir = ir;

function desenharNav() {
  $('hdr-cad') && $('hdr-cad').classList.toggle('on', S.tela === 'cadastros');
  const b = (t, i, l, extra = '') =>
    `<button class="${extra}${S.tela === t ? ' on' : ''}" onclick="CP.ir('${t}')"><i class="ti ti-${i}"></i>${l}</button>`;
  $('nav').innerHTML = `<div class="nav-in">
    ${b('inicio', 'home', 'Início')}
    ${b('vendas', 'receipt', 'Vendas')}
    ${b('nova', 'plus', 'Nova venda', 'nav-new')}
    ${isAdmin() ? b('financeiro', 'wallet', 'Financeiro') + b('marketing', 'speakerphone', 'Marketing') : (podeMarketing() ? b('marketing', 'speakerphone', 'Marketing') : '') + `<button onclick="CP.sair()"><i class="ti ti-logout"></i>Sair</button>`}
  </div>`;
  $('nav').style.display = 'flex';
}

/* ============ login ============ */
let modoLogin = 'entrar';
function telaLogin(msg = '') {
  $('nav').style.display = 'none';
  $('hdr').style.display = 'none';
  $('view').innerHTML = `<div class="login">
    <div class="logo">Casa <em>Penna</em></div>
    <div class="hsub">Trajes Típicos · gestão</div>
    ${msg ? `<div class="warn">${esc(msg)}</div>` : ''}
    <div class="chips" style="justify-content:center">
      <button class="chip ${modoLogin === 'entrar' ? 'on' : ''}" onclick="CP.modoLogin('entrar')">Entrar</button>
      <button class="chip ${modoLogin === 'criar' ? 'on' : ''}" onclick="CP.modoLogin('criar')">Primeiro acesso</button>
    </div>
    ${modoLogin === 'criar' ? `<div class="info">Use o e-mail que foi cadastrado na equipe e crie uma senha.</div>` : ''}
    <div class="field"><label>E-mail</label><input id="lg-email" type="email" autocomplete="email" inputmode="email"></div>
    <div class="field"><label>Senha</label><input id="lg-senha" type="password" autocomplete="${modoLogin === 'criar' ? 'new-password' : 'current-password'}"></div>
    <button class="btn-go" id="lg-btn" onclick="CP.entrar()">${modoLogin === 'criar' ? 'Criar senha e entrar' : 'Entrar'}</button>
  </div>`;
}
CP.modoLogin = m => { modoLogin = m; telaLogin(); };

CP.entrar = async () => {
  const email = $('lg-email').value.trim().toLowerCase();
  const password = $('lg-senha').value;
  if (!email || !password) return toast('Preencha e-mail e senha', true);
  $('lg-btn').disabled = true;
  try {
    let r;
    if (modoLogin === 'criar') {
      r = await sb.auth.signUp({ email, password });
      if (!r.error && !r.data.session) r = await sb.auth.signInWithPassword({ email, password });
    } else {
      r = await sb.auth.signInWithPassword({ email, password });
    }
    if (r.error) throw r.error;
    await iniciar();
  } catch (e) {
    toast(msgErro(e), true);
    $('lg-btn') && ($('lg-btn').disabled = false);
  }
};

CP.sair = async () => {
  await sb.auth.signOut();
  S.email = null; S.membro = null;
  modoLogin = 'entrar';
  telaLogin();
};

/* ============ início ============ */
async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return telaLogin();
  S.email = session.user.email.toLowerCase();
  const { data: m } = await sb.from('membros').select('*').eq('email', S.email).maybeSingle();
  if (!m || !m.ativo) {
    await sb.auth.signOut();
    return telaLogin('Esse e-mail não está liberado no sistema. Peça para uma administradora cadastrar você na equipe.');
  }
  S.membro = m;
  $('hdr').style.display = 'flex';
  $('hdr-cad').style.display = m.papel === 'admin' ? 'flex' : 'none';
  $('hdr-sub').textContent = `${m.nome} · ${m.papel === 'admin' ? 'administradora' : 'vendedora'}`;
  $('view').innerHTML = '<div class="loading">Carregando…</div>';
  try {
    await carregarCadastros();
  } catch (e) {
    $('view').innerHTML = `<div class="empty">Não foi possível carregar os dados.<br><br><button class="btn-sec" onclick="location.reload()">Tentar de novo</button></div>`;
    return;
  }
  ir('inicio');
}

$('modal').addEventListener('click', e => { if (e.target.id === 'modal') fecharModal(); });
CP.fecharModal = fecharModal;
sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && S.membro) { S.membro = null; telaLogin(); } });
iniciar();
