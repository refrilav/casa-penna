import { sb } from './config.js?v=26';

// imagens do marketing: guardadas reduzidas num espaço privado do Supabase.
// Cada imagem vira dois arquivos: a grande (até 1440 px) e a miniatura (até 480 px).
const BUCKET = 'marketing';
const cache = {};            // caminho -> { url, ate }
const VALIDADE = 6 * 3600;   // segundos

export const urlDe = p => (cache[p] && cache[p].ate > Date.now() ? cache[p].url : '');

export async function urls(paths) {
  const falta = [...new Set(paths.filter(p => p && !urlDe(p)))];
  for (let i = 0; i < falta.length; i += 100) {
    const lote = falta.slice(i, i + 100);
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(lote, VALIDADE);
    (data || []).forEach(d => { if (d.signedUrl) cache[d.path] = { url: d.signedUrl, ate: Date.now() + (VALIDADE - 600) * 1000 }; });
  }
  return Object.fromEntries(paths.map(p => [p, urlDe(p)]));
}

// preenche o src de toda <img data-path="..."> que aparecer na tela
let pendente = null;
async function hidratar() {
  pendente = null;
  const imgs = [...document.querySelectorAll('img[data-path]')].filter(i => i.dataset.ok !== i.dataset.path);
  if (!imgs.length) return;
  const mapa = await urls(imgs.map(i => i.dataset.path));
  imgs.forEach(i => { const u = mapa[i.dataset.path]; if (u) { i.src = u; i.dataset.ok = i.dataset.path; } });
}
new MutationObserver(() => { if (!pendente) pendente = setTimeout(hidratar, 30); }).observe(document.body, { childList: true, subtree: true });

const img = (path, cls = '', extra = '') => path ? `<img data-path="${path}" class="${cls}" alt="" loading="lazy" ${extra}>` : '';
export { img };

async function reduzir(file, max, qualidade) {
  const bmp = await createImageBitmap(file);
  const esc = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * esc); c.height = Math.round(bmp.height * esc);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('Imagem inválida')), 'image/jpeg', qualidade));
}

export async function enviarImagem(file, pasta) {
  if (!file.type.startsWith('image/')) throw new Error('Arquivo não é imagem');
  const id = crypto.randomUUID();
  const [grande, mini] = await Promise.all([reduzir(file, 1440, 0.82), reduzir(file, 480, 0.75)]);
  const path = `${pasta}/${id}.jpg`, thumb = `${pasta}/${id}_p.jpg`;
  const st = sb.storage.from(BUCKET);
  const r1 = await st.upload(path, grande, { contentType: 'image/jpeg' });
  if (r1.error) throw r1.error;
  const r2 = await st.upload(thumb, mini, { contentType: 'image/jpeg' });
  if (r2.error) { await st.remove([path]); throw r2.error; }
  return { path, thumb };
}

export async function apagarArquivos(paths) {
  const l = paths.filter(Boolean);
  if (l.length) await sb.storage.from(BUCKET).remove(l);
}
