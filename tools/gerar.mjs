// Gera páginas próprias de cada livro (para Google e prévia no WhatsApp), o catálogo, sitemap e robots.
// Uso: node tools/gerar.mjs  (lê os livros publicados no Supabase com a chave pública)
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { ARTIGOS } from './blog.mjs';
import { SEO } from './seo.mjs';
import { APRENDE } from './aprende.mjs';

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
const capa = b => b.cover_path ? `${SB}/storage/v1/object/public/capas/${encodeURIComponent(b.cover_path)}` : `${SITE}/og-editora.jpg`;
const curta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
// lastmod do sitemap = dia em que o HTML da página mudou de verdade (o Google relê o sitemap sozinho e usa essa data)
const hoje = new Date().toISOString().slice(0, 10);
const antes = {};
try { for (const m of readFileSync(join(RAIZ, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)) antes[m[1]] = m[2]; } catch {}
const mod = {};
const grava = (arq, html, url, base) => { const velho = existsSync(arq) ? readFileSync(arq, 'utf8') : null;
  if (velho !== html) { writeFileSync(arq, html); mod[url] = hoje; } else mod[url] = antes[url] || base || hoje; };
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
article{background:#fff;border-radius:16px;padding:20px 20px 8px;font-size:1.04rem}article h2{font-size:1.22rem;margin:26px 0 8px}article ul{padding-left:20px}article li{margin:4px 0}
.dica{background:#fff8d6;border-left:4px solid #ffc400;padding:12px 14px;border-radius:10px;margin:14px 0}.tag{display:inline-block;background:#e0f7fb;color:#0e7490;font-weight:700;font-size:.76rem;padding:3px 10px;border-radius:999px;text-transform:uppercase}
.livrobox{display:grid;grid-template-columns:90px 1fr;gap:14px;align-items:center;background:#f3f0ff;border-radius:14px;padding:12px;margin:14px 0;text-decoration:none}.livrobox img{width:90px;aspect-ratio:2/3;object-fit:cover;border-radius:8px}.livrobox b{display:block}.livrobox span{color:#1f8a62;font-weight:800}.livrobox em{font-style:normal;display:inline-block;margin-top:6px;background:#ffc400;color:#111;font-weight:800;padding:6px 12px;border-radius:10px;font-size:.88rem}
.posts{display:grid;gap:14px}.posts a{display:block;background:#fff;border-radius:14px;padding:16px 18px;text-decoration:none}.posts b{display:block;font-size:1.08rem;margin:6px 0 4px}.posts small{color:#666}nav.mini{font-size:.86rem;margin-bottom:8px}nav.mini a{color:#5b3fc0}
.box{background:#fff;border-radius:14px;padding:12px 18px}.box ul{margin:6px 0;padding-left:20px}.box li{margin:5px 0}.box p{margin:6px 0}.garante{color:#1f8a62;font-weight:700}
footer{text-align:center;color:#777;font-size:.82rem;padding:26px 12px}@media(max-width:560px){.topo{grid-template-columns:1fr}.topo img{max-width:220px;margin:0 auto;display:block}h1{font-size:1.4rem}}
@media(prefers-color-scheme:dark){body{background:#0f1117;color:#e9eaf0}.box{background:#1a1d27}.garante{color:#5fd3a0}article,.posts a{background:#1a1d27}.posts small{color:#a7abb8}.dica{background:#2a2614}.livrobox{background:#221d3a}.tag{background:#0f3340;color:#7fe3f5}nav.mini a{color:#cbbcff}.desc,.grade a,.bt{background:#1a1d27;border-color:#2c3040;color:#e9eaf0}.bt.comprar{background:#ffc400;color:#111}.bt.zap{background:#1fa855;color:#fff}.sub,.meta{color:#a7abb8}.cat{background:#2a2350;color:#cbbcff}}`;

const cabeca = ({ titulo, desc, url, img, extra = '', ogTitulo = titulo }) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}"><meta name="robots" content="index,follow">
<link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="product"><meta property="og:site_name" content="Editora Digital"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(ogTitulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">${extra}<style>${CSS}</style></head><body>
<header><a href="/"><img src="/marca-pena.svg" alt="">Editora <b>Digital</b></a></header>`;
const rodape = `<footer><a href="/livros/">Livros</a> · <a href="/blog/">Blog</a> · <a href="/ferramentas/">Calculadoras</a> · <a href="/academia/">Calorias e IMC</a> · <a href="/medicao-obra/">Medição de Obra</a> · <a href="/#/contato">Fale conosco</a> · <a href="/#/termos">Termos e trocas</a> · <a href="/#/privacidade">Privacidade</a><br>Editora Digital · CNPJ 66.439.729/0001-77 · Compra segura pelo Mercado Pago · Acesso liberado na sua conta assim que o pagamento é confirmado.</footer><script src="/visita.js" defer></script></body></html>`;

const cartao = b => `<a href="/livro/${b.id}/"><img src="${esc(capa(b))}" alt="Capa de ${esc(b.title)}" loading="lazy">${esc(b.title)}<span>${brl(b.price_cents)}</span></a>`;

// título e descrição para o Google: nome do livro + tema buscado + "E-book em PDF"; descrição com benefício e preço (até 155 letras)
function textosBusca(b, promo) {
  const s = SEO[b.id] || {};
  const sub = String(b.subtitle || '').trim();
  const tema = s.tema || (sub && sub.length <= 50 && /^[A-ZÀ-Ú]/.test(sub) ? sub : '');
  const titulo = `${b.title}${tema ? ': ' + tema : ''} | E-book em PDF | Editora Digital`;
  const preco = promo ? `de ${brl(promo)} por ${brl(b.price_cents)}` : `por ${brl(b.price_cents)}`;
  let ben = String(s.beneficio || curta(b.description || sub || b.title, 120)).trim();
  if (!/[.!?…]$/.test(ben)) ben += '.';
  const longo = ` E-book em PDF ${preco}. Pague com Pix ou cartão.`, curto = ` E-book em PDF ${preco}.`;
  const desc = (ben + longo).length <= 155 ? ben + longo : (ben + curto).length <= 155 ? ben + curto : curta(ben, 155 - curto.length) + curto;
  return { titulo, desc };
}

// pasta livro/ é toda gerada aqui: apaga páginas de livros que saíram da loja
const pasta = join(RAIZ, 'livro');
if (existsSync(pasta)) for (const d of readdirSync(pasta)) if (!livros.some(b => b.id === d)) rmSync(join(pasta, d), { recursive: true, force: true });

for (const b of livros) {
  const url = `${SITE}/livro/${b.id}/`; const cat = CATS[b.cat] || 'Geral';
  const promo = b.promo_de_cents > b.price_cents ? b.promo_de_cents : 0;
  const { desc, titulo } = textosBusca(b, promo);
  const ed = { '@type': 'Organization', name: 'Editora Digital', url: SITE + '/', logo: SITE + '/apple-touch-icon.png' };
  const autor = !b.author || b.author === 'Editora Digital' ? ed : { '@type': 'Person', name: b.author };
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': ['Product', 'Book'], '@id': url + '#livro', name: b.title, alternateName: b.subtitle || undefined, description: curta(b.description || b.subtitle || b.title, 500), image: capa(b), url, sku: b.id,
      inLanguage: 'pt-BR', bookFormat: 'https://schema.org/EBook', numberOfPages: b.pages || undefined, author: autor, publisher: ed, brand: { '@type': 'Brand', name: 'Editora Digital' }, category: cat,
      offers: { '@type': 'Offer', price: (b.price_cents / 100).toFixed(2), priceCurrency: 'BRL', availability: b.status === 'published' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url, seller: ed } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Livros', item: SITE + '/livros/' },
      { '@type': 'ListItem', position: 3, name: b.title, item: url }] }] };
  const zap = 'https://wa.me/?text=' + encodeURIComponent(`${b.title} — e-book por ${brl(b.price_cents)}\n${url}`);
  const perto = (x, y) => Math.abs(x.price_cents - b.price_cents) - Math.abs(y.price_cents - b.price_cents);
  const outros = livros.filter(x => x.id !== b.id && x.cat === b.cat).sort(perto).slice(0, 6);
  const mais = outros.length ? outros : livros.filter(x => x.id !== b.id && x.cat !== 'infantil').sort(perto).slice(0, 6);
  const ap = APRENDE[b.id]; const bonus = Array.isArray(b.bonus) ? b.bonus.filter(x => x && x.nome) : [];
  const recebe = [`E-book em PDF${b.pages ? ` com ${b.pages} páginas` : ''}, para ler no site ou baixar`, 'Ouça o livro em voz alta no leitor do site', ...bonus.map(x => `Bônus: ${x.nome}`), 'Liberado na sua conta assim que o Pix ou o cartão for aprovado'];
  const html = cabeca({ titulo, desc, url, img: capa(b), ogTitulo: `${b.title} | E-book em PDF por ${brl(b.price_cents)}`, extra: `<meta property="og:image:alt" content="Capa do e-book ${esc(b.title)}"><meta property="product:price:amount" content="${(b.price_cents / 100).toFixed(2)}"><meta property="product:price:currency" content="BRL"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }) + `
<main><div class="topo"><img src="${esc(capa(b))}" alt="Capa do e-book ${esc(b.title)}"><div>
<span class="cat">${esc(cat)}</span><h1>${esc(b.title)}</h1>${b.subtitle ? `<p class="sub">${esc(b.subtitle)}</p>` : ''}
<div class="meta">E-book em PDF${b.pages ? ` · ${b.pages} páginas` : ''} · ${esc(b.author || 'Editora Digital')}</div>
<div class="preco">${promo ? `<s>${brl(promo)}</s>` : ''}${brl(b.price_cents)}</div>
<div class="bts"><a class="bt comprar" href="/#/comprar/${b.id}">Comprar agora</a><a class="bt zap" href="${esc(zap)}" target="_blank" rel="noopener">Compartilhar no WhatsApp</a></div>
</div></div>
${ferrDe(b.id) ? `<p><a class="bt" href="/ferramentas/${ferrDe(b.id)[0]}/">Calculadora grátis: ${esc(ferrDe(b.id)[1].curto)}</a></p>` : ''}
<h2>Sobre este livro</h2><div class="desc">${esc(b.description || 'Sem descrição.')}</div>
${ap ? `<h2>O que você vai aprender</h2><div class="box"><p><b>Para quem é:</b> ${esc(ap.para)}</p><ul>${ap.itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
<h2>O que você recebe</h2><div class="box"><ul>${recebe.map(i => `<li>${esc(i)}</li>`).join('')}</ul><p class="garante">Compra protegida pelo Código de Defesa do Consumidor (art. 49).</p></div>
<div class="bts"><a class="bt comprar" href="/#/comprar/${b.id}">Comprar por ${brl(b.price_cents)}</a></div>
<h2>Veja também</h2><div class="grade">${mais.map(cartao).join('')}</div>
<p style="margin-top:22px"><a class="bt" href="/livros/">Ver todos os livros</a></p></main>` + rodape;
  mkdirSync(join(pasta, b.id), { recursive: true });
  grava(join(pasta, b.id, 'index.html'), html, url, String(b.updated_at || b.created_at || '').slice(0, 10));
}

// catálogo estático (ajuda o Google a achar todos os livros)
const porCat = Object.entries(CATS).map(([k, n]) => [n, livros.filter(b => b.cat === k)]).filter(([, l]) => l.length);
const cat = cabeca({ titulo: 'Todos os e-books | Editora Digital', desc: 'Catálogo completo de e-books em PDF da Editora Digital: negócios, finanças, agronegócio, carreira, saúde, idiomas e livros infantis.', url: `${SITE}/livros/`, img: `${SITE}/og-editora.jpg` }) +
  `<main><h1>Todos os e-books</h1>${porCat.map(([n, l]) => `<h2>${esc(n)}</h2><div class="grade">${l.map(cartao).join('')}</div>`).join('')}<p style="margin-top:22px"><a class="bt comprar" href="/">Abrir a loja</a></p></main>` + rodape;
mkdirSync(join(RAIZ, 'livros'), { recursive: true });
grava(join(RAIZ, 'livros', 'index.html'), cat, `${SITE}/livros/`);

// páginas das calculadoras (atraem gente do Google para os livros)
for (const [k, f] of Object.entries(FERR)) {
  const lv = livros.find(b => b.id === f.livro); const url = `${SITE}/ferramentas/${k}/`;
  const html = cabeca({ titulo: `${f.titulo} grátis | Editora Digital`, desc: f.sobre, url, img: lv ? capa(lv) : `${SITE}/og-editora.jpg` }) +
    `<main><h1>${esc(f.titulo)}</h1><p class="sub">${esc(f.sobre)}</p><div class="desc" id="ferrbox" style="white-space:normal"></div>
${lv ? `<h2>Aprenda a melhorar esse número</h2><div class="grade">${cartao(lv)}</div>` : ''}
<p style="margin-top:22px"><a class="bt" href="/ferramentas/">Todas as calculadoras</a> <a class="bt comprar" href="/">Abrir a loja</a></p></main>
<script src="/ferramentas.js"></script><script>(function(){var F=window.Ferramentas;var s=document.createElement('style');s.textContent=F.CSS;document.head.appendChild(s);F.montar(document.getElementById('ferrbox'),${JSON.stringify(k)},${lv ? "function(x){return '/livro/'+x+'/'}" : 'null'});})();</script>` + rodape;
  mkdirSync(join(RAIZ, 'ferramentas', k), { recursive: true }); grava(join(RAIZ, 'ferramentas', k, 'index.html'), html, url);
}
grava(join(RAIZ, 'ferramentas', 'index.html'), cabeca({ titulo: 'Calculadoras grátis para o produtor e para o seu bolso | Editora Digital', desc: 'Calculadoras grátis: custo da arroba, custo do litro de leite, preço da hortaliça, custo da saca de soja e milho, juros compostos e medição de obra.', url: `${SITE}/ferramentas/`, img: `${SITE}/og-editora.jpg` }) +
  `<main><h1>Calculadoras grátis</h1><div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${Object.entries(FERR).map(([k, f]) => `<a href="/ferramentas/${k}/" style="padding:14px"><b>${esc(f.curto)}</b><br><small style="font-weight:400">${esc(f.sobre)}</small></a>`).join('')}</div><h2>Para a obra</h2><div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))"><a href="/medicao-obra/" style="padding:14px"><b>Medição de Obra</b><br><small style="font-weight:400">Mapa colorido do prédio ou das casas, FVS, medição por empreiteiro e planilha do Excel. Os dados ficam só no seu celular.</small></a></div><h2>Para quem treina</h2><div class="grade" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))"><a href="/academia/calorias/" style="padding:14px"><b>Calorias do dia</b><br><small style="font-weight:400">Some as calorias dos alimentos que você comeu, pela tabela TACO.</small></a><a href="/academia/imc/" style="padding:14px"><b>Calcular IMC</b><br><small style="font-weight:400">Veja se está abaixo, no normal ou acima pela tabela da OMS.</small></a></div></main>` + rodape, `${SITE}/ferramentas/`);

// academia: calorias dos alimentos (tabela TACO) e IMC (OMS). Páginas próprias para o Google; não monta dieta nem cardápio.
const ctxA = { window: {} }; vm.runInNewContext(readFileSync(join(RAIZ, 'academia.js'), 'utf8'), ctxA);
const AC = ctxA.window.Academia;
const ACD = [];
if (AC) {
  const nf = (v, d = 1) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
  const kp = a => a[9] ? Math.round(a[3] * a[9] / 100) : null;
  const gNome = Object.fromEntries(AC.GRUPOS);
  const livrosAc = AC.LIVROS.map(id => livros.find(b => b.id === id)).filter(Boolean);
  const blocoLivros = livrosAc.length ? `<h2>Leituras sobre o assunto</h2><div class="grade">${livrosAc.map(cartao).join('')}</div>` : '';
  const avisoFonte = `<p class="acd-aviso">${esc(AC.AVISO)}</p><p class="meta">Calorias e nutrientes por 100 g: ${esc(AC.FONTE)}. As medidas caseiras (colher, unidade, fatia) são aproximadas. Faixas do IMC: Organização Mundial da Saúde (OMS).</p>`;
  const estilo = `<style>${AC.CSS}.acd-cards{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));margin:14px 0}.acd-cards a{display:grid;gap:4px;background:#fff;border-radius:14px;padding:16px 18px;text-decoration:none;border:2px solid #1f8a52}.acd-cards b{font-size:1.1rem}
.acd-tabela{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;font-size:.92rem}.acd-tabela th,.acd-tabela td{text-align:left;padding:9px 10px;border-bottom:1px solid #e6e8ef}.acd-tabela td:not(:first-child),.acd-tabela th:not(:first-child){text-align:right;white-space:nowrap}.acd-tabela a{color:#5b3fc0}
.acd-grande{display:flex;flex-wrap:wrap;gap:12px;margin:12px 0}.acd-grande div{flex:1;min-width:150px;background:#fff;border-radius:14px;padding:14px 16px}.acd-grande b{display:block;font-size:2rem;line-height:1.15}.acd-grande span{color:#666;font-size:.88rem}
.acd-links{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.acd-links a{background:#fff;border-radius:999px;padding:7px 12px;text-decoration:none;font-size:.88rem;font-weight:600}
@media(prefers-color-scheme:dark){.acd-cards a,.acd-tabela,.acd-grande div,.acd-links a{background:#1a1d27}.acd-tabela th,.acd-tabela td{border-color:#2c3040}.acd-tabela a{color:#cbbcff}.acd-grande span{color:#a7abb8}}</style>`;
  const ogw = h => h.replace('<meta property="og:type" content="product">', '<meta property="og:type" content="website">');
  const migalha = (itens) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: itens.map(([nome, u], i) => ({ '@type': 'ListItem', position: i + 1, name: nome, item: u })) }).replace(/</g, '\\u003c')}</script>`;
  const tabela = lista => `<div style="overflow-x:auto"><table class="acd-tabela"><thead><tr><th>Alimento</th><th>kcal em 100 g</th><th>Proteína</th><th>Medida caseira</th></tr></thead><tbody>${lista.map(a => `<tr><td><a href="/academia/calorias/${a[0]}/">${esc(a[1])}</a></td><td>${a[3]}</td><td>${nf(a[4])} g</td><td>${a[9] ? `${kp(a)} kcal (${esc(a[8])})` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  const script = corpo => `<script src="/academia.js"></script><script>(function(){var A=window.Academia;${corpo}})();</script>`;
  mkdirSync(join(RAIZ, 'academia', 'calorias'), { recursive: true });
  for (const d of readdirSync(join(RAIZ, 'academia', 'calorias'))) if (d !== 'index.html' && !AC.porSlug[d]) rmSync(join(RAIZ, 'academia', 'calorias', d), { recursive: true, force: true });

  // hub com a tabela completa
  let url = `${SITE}/academia/`;
  grava(join(RAIZ, 'academia', 'index.html'), ogw(cabeca({ titulo: 'Tabela de calorias dos alimentos e cálculo do IMC grátis | Editora Digital', desc: `Calorias de ${AC.ALIMENTOS.length} alimentos do dia a dia pela tabela TACO, calculadora de calorias do dia e cálculo do IMC pelas faixas da OMS. Grátis, para quem treina.`, url, img: `${SITE}/og-editora.jpg`, extra: estilo + migalha([['Início', SITE + '/'], ['Academia', url]]) })) +
    `<main><nav class="mini"><a href="/">Início</a> › Academia</nav><h1>Calorias dos alimentos e IMC</h1><p class="sub">Para quem treina e quer saber quanto está comendo. Grátis, direto no celular.</p>
<div class="acd-cards"><a href="/academia/calorias/"><b>Calculadora de calorias do dia</b><span>Escolha os alimentos e as quantidades e veja o total de calorias, proteína, carboidrato e gordura.</span></a><a href="/academia/imc/"><b>Calcular IMC</b><span>Digite peso e altura e veja se está abaixo, no normal ou acima pela tabela da OMS.</span></a></div>
<h2>Tabela de calorias dos alimentos</h2><p>Valores por 100 g do alimento, da tabela TACO da Unicamp. Toque no nome para ver todos os nutrientes.</p>
${AC.GRUPOS.map(([g, gn]) => `<h2>${esc(gn)}</h2>${tabela(AC.ALIMENTOS.filter(a => a[2] === g))}`).join('')}
${avisoFonte}${blocoLivros}<p style="margin-top:22px"><a class="bt comprar" href="/academia/calorias/">Somar as calorias do meu dia</a> <a class="bt" href="/">Abrir a loja</a></p></main>` + rodape, url);
  ACD.push(url);

  // calculadora de calorias
  url = `${SITE}/academia/calorias/`;
  const populares = ['ovo-cozido', 'peito-de-frango-grelhado', 'arroz-branco-cozido', 'feijao-carioca-cozido', 'banana-prata', 'batata-doce-cozida', 'pao-frances', 'aveia-em-flocos', 'patinho-grelhado', 'tapioca-com-manteiga', 'cuscuz-de-milho', 'atum-em-lata'].map(s => AC.porSlug[s]).filter(Boolean);
  grava(join(RAIZ, 'academia', 'calorias', 'index.html'), ogw(cabeca({ titulo: 'Calculadora de calorias dos alimentos grátis (tabela TACO) | Editora Digital', desc: 'Some as calorias do que você comeu no dia: escolha os alimentos e as quantidades e veja calorias, proteína, carboidrato e gordura. Dados da tabela TACO. Grátis.', url, img: `${SITE}/og-editora.jpg`, extra: estilo + migalha([['Início', SITE + '/'], ['Academia', SITE + '/academia/'], ['Calculadora de calorias', url]]) })) +
    `<main style="max-width:980px"><nav class="mini"><a href="/academia/">Academia</a> › Calorias</nav><h1>Calculadora de calorias do dia</h1><p class="sub">Busque o alimento, toque em + e ajuste a quantidade em gramas ou em medida caseira. O total aparece na hora.</p>
<div id="acdbox"><noscript>Ative o JavaScript para usar a calculadora. A <a href="/academia/">tabela de calorias</a> funciona sem ele.</noscript></div>
${avisoFonte}<h2>Mais buscados</h2><div class="acd-links">${populares.map(a => `<a href="/academia/calorias/${a[0]}/">Calorias: ${esc(a[1])}</a>`).join('')}</div>
<p><a href="/academia/">Ver a tabela completa com ${AC.ALIMENTOS.length} alimentos</a> · <a href="/academia/imc/">Calcular IMC</a></p>${blocoLivros}</main>
${script(`var q=new URLSearchParams(location.search).get('add');A.montarCalorias(document.getElementById('acdbox'),{inicial:q&&A.porSlug[q]?q:null,linkAlimento:function(s){return '/academia/calorias/'+s+'/'}});if(q&&history.replaceState)history.replaceState(null,'',location.pathname);`)}` + rodape, url);
  ACD.push(url);

  // IMC
  url = `${SITE}/academia/imc/`;
  mkdirSync(join(RAIZ, 'academia', 'imc'), { recursive: true });
  const faixas = [['Menor que 18,5', 'Abaixo do peso'], ['18,5 a 24,9', 'Peso normal'], ['25 a 29,9', 'Sobrepeso'], ['30 a 34,9', 'Obesidade grau I'], ['35 a 39,9', 'Obesidade grau II'], ['40 ou mais', 'Obesidade grau III']];
  grava(join(RAIZ, 'academia', 'imc', 'index.html'), ogw(cabeca({ titulo: 'Calcular IMC grátis: tabela da OMS e peso ideal para a sua altura | Editora Digital', desc: 'Calcule o seu IMC com peso e altura e veja se está abaixo, no peso normal ou acima pela tabela da OMS, com a faixa de peso para a sua altura. Grátis.', url, img: `${SITE}/og-editora.jpg`, extra: estilo + migalha([['Início', SITE + '/'], ['Academia', SITE + '/academia/'], ['Calcular IMC', url]]) })) +
    `<main><nav class="mini"><a href="/academia/">Academia</a> › IMC</nav><h1>Calcular IMC</h1><p class="sub">Digite o seu peso e a sua altura. O resultado mostra o número do IMC e a faixa da OMS.</p>
<div id="acdbox"><noscript>Ative o JavaScript para calcular. A conta está explicada logo abaixo.</noscript></div>
<h2>Tabela do IMC (OMS, adultos)</h2><div style="overflow-x:auto"><table class="acd-tabela"><thead><tr><th>IMC</th><th style="text-align:left">Faixa</th></tr></thead><tbody>${faixas.map(([a, b]) => `<tr><td style="text-align:left">${a}</td><td style="text-align:left">${b}</td></tr>`).join('')}</tbody></table></div>
<h2>Como calcular o IMC</h2><article><p>O IMC (índice de massa corporal) é o peso em quilos dividido pela altura em metros ao quadrado.</p><p class="dica">Exemplo: 72 kg e 1,75 m. 1,75 × 1,75 = 3,06. 72 ÷ 3,06 = IMC 23,5, que fica no peso normal.</p>
<p>Vale para adultos de 20 anos ou mais. Não serve para crianças, adolescentes e gestantes. Quem treina e tem muito músculo pode dar IMC alto sem ter gordura em excesso, porque a conta não separa músculo de gordura.</p></article>
${avisoFonte}<p><a href="/academia/calorias/">Calculadora de calorias do dia</a> · <a href="/academia/">Tabela de calorias dos alimentos</a></p>${blocoLivros}</main>
${script(`A.montarImc(document.getElementById('acdbox'),{semTabela:true});`)}` + rodape, url);
  ACD.push(url);

  // uma página por alimento (ex.: "calorias do ovo cozido")
  for (const a of AC.ALIMENTOS) {
    url = `${SITE}/academia/calorias/${a[0]}/`;
    const p = a[9] ? `${a[8]} (${a[9]} g)` : '';
    const titulo = a[9] ? `${a[1]}: quantas calorias tem? ${kp(a)} kcal por ${a[8]} | Editora Digital` : `${a[1]}: quantas calorias tem? ${a[3]} kcal em 100 g | Editora Digital`;
    const desc = `${a[1]} tem ${a[3]} kcal em 100 g${a[9] ? ` (cerca de ${kp(a)} kcal por ${a[8]})` : ''}, com ${nf(a[4])} g de proteína, ${nf(a[5])} g de carboidrato e ${nf(a[6])} g de gordura, pela tabela TACO.`;
    const linha = (rot, v, un) => `<tr><td>${rot}</td><td>${nf(v)} ${un}</td>${a[9] ? `<td>${nf(v * a[9] / 100)} ${un}</td>` : ''}</tr>`;
    const parecidos = AC.ALIMENTOS.filter(x => x[2] === a[2] && x[0] !== a[0]);
    const html = ogw(cabeca({ titulo, desc, url, img: `${SITE}/og-editora.jpg`, extra: estilo + migalha([['Início', SITE + '/'], ['Academia', SITE + '/academia/'], ['Calorias dos alimentos', SITE + '/academia/calorias/'], [a[1], url]]) })) +
      `<main><nav class="mini"><a href="/academia/">Academia</a> › <a href="/academia/calorias/">Calorias</a> › ${esc(gNome[a[2]])}</nav><h1>Calorias: ${esc(a[1])}</h1>
<div class="acd-grande"><div><b>${a[3]} kcal</b><span>em 100 g</span></div>${a[9] ? `<div><b>${kp(a)} kcal</b><span>${esc(p)}, medida aproximada</span></div>` : ''}</div>
<div style="overflow-x:auto"><table class="acd-tabela"><thead><tr><th>Nutriente</th><th>100 g</th>${a[9] ? `<th>${esc(p)}</th>` : ''}</tr></thead><tbody>
${linha('Calorias', a[3], 'kcal')}${linha('Proteína', a[4], 'g')}${linha('Carboidrato', a[5], 'g')}${linha('Gordura', a[6], 'g')}${a[7] > 0 ? linha('Fibra', a[7], 'g') : ''}</tbody></table></div>
<p class="meta">Na tabela TACO: “${esc(a[11])}”.</p>
<div class="bts"><a class="bt comprar" href="/academia/calorias/?add=${a[0]}">Somar no meu dia</a><a class="bt" href="/academia/imc/">Calcular IMC</a></div>
${parecidos.length ? `<h2>Compare com outros alimentos: ${esc(gNome[a[2]])}</h2>${tabela(parecidos)}` : ''}
${avisoFonte}${blocoLivros}<p style="margin-top:22px"><a class="bt" href="/academia/">Tabela completa de calorias</a></p></main>` + rodape;
    mkdirSync(join(RAIZ, 'academia', 'calorias', a[0]), { recursive: true });
    grava(join(RAIZ, 'academia', 'calorias', a[0], 'index.html'), html, url);
    ACD.push(url);
  }
}


// blog: artigos que trazem gente do Google para os livros
const porId = Object.fromEntries(livros.map(b => [b.id, b]));
const caixaLivro = id => { const b = porId[id]; if (!b) return ''; return `<a class="livrobox" href="/livro/${b.id}/"><img src="${esc(capa(b))}" alt="Capa de ${esc(b.title)}" loading="lazy"><div><b>${esc(b.title)}</b><span>${brl(b.price_cents)}</span><br><em>Ver o livro</em></div></a>`; };
const corpoHtml = t => { let out = '', lista = false; const fecha = () => { if (lista) { out += '</ul>'; lista = false; } };
  for (const l of t.split('\n').map(x => x.trim()).filter(Boolean)) {
    if (l.startsWith('- ')) { if (!lista) { out += '<ul>'; lista = true; } out += `<li>${esc(l.slice(2))}</li>`; continue; }
    fecha();
    if (l.startsWith('## ')) out += `<h2>${esc(l.slice(3))}</h2>`;
    else if (l.startsWith('> ')) out += `<p class="dica">${esc(l.slice(2))}</p>`;
    else if (/^\[\[[a-z0-9-]+\]\]$/.test(l)) out += caixaLivro(l.slice(2, -2));
    else if (/^\{\{ferr:[a-z0-9-]+\}\}$/.test(l)) { const k = l.slice(7, -2), f = FERR[k]; if (f) out += `<p><a class="bt comprar" href="/ferramentas/${k}/">Calculadora grátis: ${esc(f.curto)}</a></p>`; }
    else out += `<p>${esc(l)}</p>`;
  }
  fecha(); return out; };
const dataBR = d => d.split('-').reverse().join('/');
mkdirSync(join(RAIZ, 'blog'), { recursive: true });
for (const d of readdirSync(join(RAIZ, 'blog'))) if (d !== 'index.html' && !ARTIGOS.some(a => a.slug === d)) rmSync(join(RAIZ, 'blog', d), { recursive: true, force: true });
for (const a of ARTIGOS) {
  const url = `${SITE}/blog/${a.slug}/`; const img = porId[a.livros[0]] ? capa(porId[a.livros[0]]) : `${SITE}/og-editora.jpg`;
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.titulo, description: a.desc, image: img, datePublished: a.data, dateModified: a.data, inLanguage: 'pt-BR', mainEntityOfPage: url,
    author: { '@type': 'Organization', name: 'Editora Digital', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Editora Digital', logo: { '@type': 'ImageObject', url: SITE + '/apple-touch-icon.png' } } };
  const outros = [...ARTIGOS.filter(x => x.slug !== a.slug && x.tag === a.tag), ...ARTIGOS.filter(x => x.tag !== a.tag)].slice(0, 4);
  const html = cabeca({ titulo: `${a.titulo} | Blog Editora Digital`, desc: a.desc, url, img, extra: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }).replace('<meta property="og:type" content="product">', '<meta property="og:type" content="article">') +
    `<main><nav class="mini"><a href="/blog/">Blog</a> › ${esc(a.tag)}</nav><span class="tag">${esc(a.tag)}</span><h1>${esc(a.titulo)}</h1><p class="meta">Editora Digital · ${dataBR(a.data)}</p>
<article>${corpoHtml(a.corpo)}</article>
<h2>Leia também</h2><div class="posts">${outros.map(x => `<a href="/blog/${x.slug}/"><span class="tag">${esc(x.tag)}</span><b>${esc(x.titulo)}</b><small>${esc(x.desc)}</small></a>`).join('')}</div>
<p style="margin-top:22px"><a class="bt comprar" href="/">Abrir a loja</a> <a class="bt" href="/livros/">Ver todos os livros</a></p></main>` + rodape;
  mkdirSync(join(RAIZ, 'blog', a.slug), { recursive: true }); grava(join(RAIZ, 'blog', a.slug, 'index.html'), html, url, a.atualizado || a.data);
}
grava(join(RAIZ, 'blog', 'index.html'), cabeca({ titulo: 'Blog da Editora Digital: e-books, renda extra, negócios e carreira', desc: 'Artigos práticos sobre como criar e vender e-books, renda extra, preço de venda, pequenos negócios e carreira.', url: `${SITE}/blog/`, img: `${SITE}/og-editora.jpg` }) +
  `<main><h1>Blog da Editora Digital</h1><p class="sub">Guias práticos e gratuitos para ganhar dinheiro, organizar o negócio e crescer na carreira.</p><div class="posts">${ARTIGOS.map(x => `<a href="/blog/${x.slug}/"><span class="tag">${esc(x.tag)}</span><b>${esc(x.titulo)}</b><small>${esc(x.desc)}</small></a>`).join('')}</div>
<p style="margin-top:22px"><a class="bt comprar" href="/">Abrir a loja</a></p></main>` + rodape, `${SITE}/blog/`);

const L = u => mod[u] || antes[u] || hoje;
const recente = (...d) => d.sort().pop();
const urls = [[`${SITE}/`, recente(L(`${SITE}/livros/`), L(`${SITE}/blog/`), L(`${SITE}/ferramentas/`), ...ACD.slice(0, 3).map(L))], [`${SITE}/livros/`, L(`${SITE}/livros/`)], [`${SITE}/ferramentas/`, L(`${SITE}/ferramentas/`)], [`${SITE}/blog/`, L(`${SITE}/blog/`)],
  ...ARTIGOS.map(a => `${SITE}/blog/${a.slug}/`), ...Object.keys(FERR).map(k => `${SITE}/ferramentas/${k}/`), `${SITE}/medicao-obra/`, ...ACD, ...livros.map(b => `${SITE}/livro/${b.id}/`)].map(x => Array.isArray(x) ? x : [x, L(x)]);
writeFileSync(join(RAIZ, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// Robôs de IA não podem copiar o site (pedido do dono, 10/12/2026). Google, Bing e prévias do WhatsApp continuam liberados.
const ROBOS_IA = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-Web', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Google-CloudVertexBot', 'Applebot-Extended', 'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Amazonbot', 'meta-externalagent', 'meta-externalfetcher', 'FacebookBot', 'cohere-ai', 'cohere-training-data-crawler', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'omgili', 'YouBot', 'Timpibot', 'DuckAssistBot', 'MistralAI-User', 'AI2Bot', 'Ai2Bot-Dolma', 'Scrapy', 'img2dataset', 'SemrushBot-OCOB', 'Kangaroo Bot', 'webzio-extended', 'TikTokSpider'];
writeFileSync(join(RAIZ, 'robots.txt'), ROBOS_IA.map(r => `User-agent: ${r}\nDisallow: /\n`).join('\n') + `\nUser-agent: *\nAllow: /\nDisallow: /tools/\nDisallow: /.github/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`ok: ${livros.length} livros`);
