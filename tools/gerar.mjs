// Gera páginas próprias de cada livro (para Google e prévia no WhatsApp), o catálogo, sitemap e robots.
// Uso: node tools/gerar.mjs  (lê os livros publicados no Supabase com a chave pública)
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://editoradigital.github.io';
const ctx = { window: {} }; vm.runInNewContext(readFileSync(join(RAIZ, 'ferramentas.js'), 'utf8'), ctx);
const FERR = ctx.window.FERR || {};
const ferrDe = id => Object.entries(FERR).find(([, f]) => (f.livros || [f.livro]).includes(id));
const SB = 'https://srupdryynsnkqfgzcnqm.supabase.co';
const KEY = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ';
const CATS = { negocios: 'Negócios', financas: 'Finanças', produtividade: 'Produtividade', tecnologia: 'Tecnologia', agronegocio: 'Agronegócio', saude: 'Saúde', engenharia: 'Engenharia', carreira: 'Carreira', idiomas: 'Idiomas', infantil: 'Infantil' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const brl = c => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const capa = b => b.cover_path ? `${SB}/storage/v1/object/public/capas/${encodeURIComponent(b.cover_path)}` : `${SITE}/apple-touch-icon.png`;
const curta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
const okId = id => /^[a-z0-9][a-z0-9-]{0,79}$/.test(id);

const r = await fetch(`${SB}/rest/v1/books?select=*&status=eq.published&order=created_at.desc`, { headers: { apikey: KEY } });
if (!r.ok) throw new Error('Supabase respondeu ' + r.status);
const livros = (await r.json()).filter(b => okId(b.id) && b.title);
if (!livros.length) throw new Error('nenhum livro publicado: nada foi alterado');

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f6fa;color:#14161f;line-height:1.55}
a{color:inherit}header{background:linear-gradient(120deg,#0b0f2a,#2a1260 55%,#0f3b55);padding:14px 18px}header a{color:#fff;text-decoration:none;font-weight:800;font-size:1.25rem;letter-spacing:.2px;display:inline-flex;gap:10px;align-items:center}
header img{width:34px;height:34px}header b{background:linear-gradient(90deg,#6ff3ff,#c86bff);-webkit-background-clip:text;background-clip:text;color:transparent}
main{max-width:860px;margin:0 auto;padding:18px}.topo{display:grid;grid-template-columns:minmax(130px,220px) 1fr;gap:18px;align-items:start}
.topo img{width:100%;border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.22);aspect-ratio:2/3;object-fit:cover;background:#ddd}
.cat{display:inline-block;background:#ece6ff;color:#5b3fc0;font-weight:700;font-size:.78rem;padding:3px 10px;border-radius:999px;text-transform:uppercase}
h1{font-size:1.6rem;line-height:1.2;margin:8px 0 4px}.sub{color:#555;margin:0 0 10px}.meta{color:#666;font-size:.88rem}
.preco{font-size:1.7rem;font-weight:800;margin:10px 0}.preco s{font-size:1rem;color:#888;font-weight:500;margin-right:8px}
.bts{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.bt{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 18px;border-radius:12px;font-weight:700;text-decoration:none;border:1px solid #d5d8e3;background:#fff}
.bt.comprar{background:#ffc400;border-color:#ffc400;color:#111}.bt.zap{background:#1fa855;border-color:#1fa855;color:#fff}
.desc{background:#fff;border-radius:14px;padding:16px 18px;margin-top:16px;white-space:pre-line}h2{font-size:1.15rem;margin:22px 0 10px}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px}.grade a{text-decoration:none;background:#fff;border-radius:12px;padding:8px;font-size:.86rem;font-weight:600}
.grade img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:8px;display:block;margin-bottom:6px;background:#ddd}.grade span{display:block;color:#1f8a62;font-weight:800}
footer{text-align:center;color:#777;font-size:.82rem;padding:26px 12px}@media(max-width:560px){.topo{grid-template-columns:1fr}.topo img{max-width:220px;margin:0 auto;display:block}h1{font-size:1.4rem}}
@media(prefers-color-scheme:dark){body{background:#0f1117;color:#e9eaf0}.desc,.grade a,.bt{background:#1a1d27;border-color:#2c3040;color:#e9eaf0}.bt.comprar{background:#ffc400;color:#111}.bt.zap{background:#1fa855;color:#fff}.sub,.meta{color:#a7abb8}.cat{background:#2a2350;color:#cbbcff}}`;

const cabeca = ({ titulo, desc, url, img, extra = '' }) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}"><meta name="robots" content="index,follow">
<link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="product"><meta property="og:site_name" content="Editora Digital"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">${extra}<style>${CSS}</style></head><body>
<header><a href="/"><img src="/marca-pena.svg" alt="">Editora <b>Digital</b></a></header>`;
const rodape = `<footer>Editora Digital · Compra segura pelo Mercado Pago · Acesso liberado na sua conta assim que o pagamento é confirmado.</footer></body></html>`;

const cartao = b => `<a href="/livro/${b.id}/"><img src="${esc(capa(b))}" alt="Capa de ${esc(b.title)}" loading="lazy">${esc(b.title)}<span>${brl(b.price_cents)}</span></a>`;

// pasta livro/ é toda gerada aqui: apaga páginas de livros que saíram da loja
const pasta = join(RAIZ, 'livro');
if (existsSync(pasta)) for (const d of readdirSync(pasta)) if (!livros.some(b => b.id === d)) rmSync(join(pasta, d), { recursive: true, force: true });

for (const b of livros) {
  const url = `${SITE}/livro/${b.id}/`; const cat = CATS[b.cat] || 'Geral';
  const promo = b.promo_de_cents > b.price_cents ? b.promo_de_cents : 0;
  const desc = curta(b.description || b.subtitle || b.title, 155);
  const titulo = `${b.title} | E-book PDF por ${brl(b.price_cents)} | Editora Digital`;
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: b.title, description: curta(b.description || b.subtitle || b.title, 500), image: capa(b), url,
    brand: { '@type': 'Brand', name: 'Editora Digital' }, category: cat, additionalType: 'https://schema.org/Book',
    offers: { '@type': 'Offer', price: (b.price_cents / 100).toFixed(2), priceCurrency: 'BRL', availability: 'https://schema.org/InStock', url } };
  const zap = 'https://wa.me/?text=' + encodeURIComponent(`${b.title} — e-book por ${brl(b.price_cents)}\n${url}`);
  const outros = livros.filter(x => x.id !== b.id && x.cat === b.cat).slice(0, 6);
  const mais = outros.length ? outros : livros.filter(x => x.id !== b.id).slice(0, 6);
  const html = cabeca({ titulo, desc, url, img: capa(b), extra: `<meta property="product:price:amount" content="${(b.price_cents / 100).toFixed(2)}"><meta property="product:price:currency" content="BRL"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }) + `
<main><div class="topo"><img src="${esc(capa(b))}" alt="Capa do e-book ${esc(b.title)}"><div>
<span class="cat">${esc(cat)}</span><h1>${esc(b.title)}</h1>${b.subtitle ? `<p class="sub">${esc(b.subtitle)}</p>` : ''}
<div class="meta">E-book em PDF${b.pages ? ` · ${b.pages} páginas` : ''} · ${esc(b.author || 'Editora Digital')}</div>
<div class="preco">${promo ? `<s>${brl(promo)}</s>` : ''}${brl(b.price_cents)}</div>
<div class="bts"><a class="bt comprar" href="/#/livro/${b.id}">Comprar agora</a>${b.pdf_path ? `<a class="bt" href="/#/ler/${b.id}">Ler e ouvir amostra grátis</a>` : ''}<a class="bt zap" href="${esc(zap)}" target="_blank" rel="noopener">Compartilhar no WhatsApp</a></div>
</div></div>
${ferrDe(b.id) ? `<p><a class="bt" href="/ferramentas/${ferrDe(b.id)[0]}/">Calculadora grátis: ${esc(ferrDe(b.id)[1].curto)}</a></p>` : ''}
<h2>Sobre este livro</h2><div class="desc">${esc(b.description || 'Sem descrição.')}</div>
<h2>Veja também</h2><div class="grade">${mais.map(cartao).join('')}</div>
<p style="margin-top:22px"><a class="bt" href="/livros/">Ver todos os livros</a></p></main>` + rodape;
  mkdirSync(join(pasta, b.id), { recursive: true });
  writeFileSync(join(pasta, b.id, 'index.html'), html);
}

// catálogo estático (ajuda o Google a achar todos os livros)
const porCat = Object.entries(CATS).map(([k, n]) => [n, livros.filter(b => b.cat === k)]).filter(([, l]) => l.length);
const cat = cabeca({ titulo: 'Todos os e-books | Editora Digital', desc: 'Catálogo completo de e-books em PDF da Editora Digital: negócios, finanças, agronegócio, carreira, saúde, idiomas e livros infantis.', url: `${SITE}/livros/`, img: `${SITE}/apple-touch-icon.png` }) +
  `<main><h1>Todos os e-books</h1>${porCat.map(([n, l]) => `<h2>${esc(n)}</h2><div class="grade">${l.map(cartao).join('')}</div>`).join('')}<p style="margin-top:22px"><a class="bt comprar" href="/">Abrir a loja</a></p></main>` + rodape;
mkdirSync(join(RAIZ, 'livros'), { recursive: true });
writeFileSync(join(RAIZ, 'livros', 'index.html'), cat);

// páginas das calculadoras (atraem gente do Google para os livros)
for (const [k, f] of Object.entries(FERR)) {
  const lv = livros.find(b => b.id === f.livro); const url = `${SITE}/ferramentas/${k}/`;
  const html = cabeca({ titulo: `${f.titulo} grátis | Editora Digital`, desc: f.sobre, url, img: lv ? capa(lv) : `${SITE}/apple-touch-icon.png` }) +
    `<main><h1>${esc(f.titulo)}</h1><p class="sub">${esc(f.sobre)}</p><div class="desc" id="ferrbox" style="white-space:normal"></div>
${lv ? `<h2>Aprenda a melhorar esse número</h2><div class="grade">${cartao(lv)}</div>` : ''}
<p style="margin-top:22px"><a class="bt" href="/ferramentas/">Todas as calculadoras</a> <a class="bt comprar" href="/">Abrir a loja</a></p></main>
<script src="/ferramentas.js"></script><script>(function(){var F=window.Ferramentas;var s=document.createElement('style');s.textContent=F.CSS;document.head.appendChild(s);F.montar(document.getElementById('ferrbox'),${JSON.stringify(k)},${lv ? "function(x){return '/livro/'+x+'/'}" : 'null'});})();</script>` + rodape;
  mkdirSync(join(RAIZ, 'ferramentas', k), { recursive: true }); writeFileSync(join(RAIZ, 'ferramentas', k, 'index.html'), html);
}
writeFileSync(join(RAIZ, 'ferramentas', 'index.html'), cabeca({ titulo: 'Calculadoras grátis para o produtor e para o seu bolso | Editora Digital', desc: 'Calculadoras grátis: custo da arroba, custo do litro de leite, preço da hortaliça, custo da saca de soja e milho e juros compostos.', url: `${SITE}/ferramentas/`, img: `${SITE}/apple-touch-icon.png` }) +
  `<main><h1>Calculadoras grátis</h1><div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${Object.entries(FERR).map(([k, f]) => `<a href="/ferramentas/${k}/" style="padding:14px"><b>${esc(f.curto)}</b><br><small style="font-weight:400">${esc(f.sobre)}</small></a>`).join('')}</div></main>` + rodape);

const hoje = new Date().toISOString().slice(0, 10);
const urls = [[`${SITE}/`, hoje], [`${SITE}/livros/`, hoje], [`${SITE}/ferramentas/`, hoje], ...Object.keys(FERR).map(k => [`${SITE}/ferramentas/${k}/`, hoje]), ...livros.map(b => [`${SITE}/livro/${b.id}/`, String(b.updated_at || b.created_at || hoje).slice(0, 10)])];
writeFileSync(join(RAIZ, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(RAIZ, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`ok: ${livros.length} livros`);
