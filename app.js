// Editora Digital — simulação funcional no navegador (IndexedDB + localStorage). Nada vai para servidor.
'use strict';
const CATS = [['negocios', 'Negócios', '#1479a8'], ['financas', 'Finanças', '#1f8a62'], ['produtividade', 'Produtividade', '#6b4fc4'], ['tecnologia', 'Tecnologia', '#2c5fe0'], ['agronegocio', 'Agronegócio', '#6a9a2b'], ['saude', 'Saúde', '#1a9aa6'], ['engenharia', 'Engenharia', '#d9822b'], ['carreira', 'Carreira', '#2f5fd0'], ['idiomas', 'Idiomas', '#c8102e'], ['infantil', 'Infantil', '#e84a8a']];
const catName = s => (CATS.find(c => c[0] === s) || [, 'Geral'])[1];
const DEMOS = [['Finanças para MEI', 'financas', 1990], ['Gestão de Obras na Prática', 'engenharia', 3490], ['Vendas sem Complicação', 'negocios', 2490], ['Rotina de Alta Performance', 'produtividade', 1990], ['Primeiros Passos em IA', 'tecnologia', 2990], ['Manejo de Pastagem', 'agronegocio', 2790], ['Sono e Energia', 'saude', 1790]]
  .map((d, i) => ({ id: 'demo' + i, title: d[0], cat: d[1], priceCents: d[2], author: 'Exemplo', desc: 'Livro de demonstração. Não está à venda.', demo: true, status: 'published', staticCover: 'c/' + i + '.png', created: 0 }));
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const toCents = v => { const n = Number(String(v).replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
const MEM = {};
const ls = { get(k, d) { try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch { } return k in MEM ? MEM[k] : d; }, set(k, v) { MEM[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };

// ---------- armazenamento ----------
// NUVEM (dentro do Claude): db + assets do artifact — permanente, vale em qualquer aparelho.
// LOCAL (fora do Claude): IndexedDB, com memória como último recurso.
const withTimeout = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Sem resposta do servidor. Verifique a internet e tente de novo.')), ms))]);
let C = null; // {db, assets, user, uid, owner}
const cloudReady = (async () => {
  try {
    if (!window.claude?.use) return null;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!db || !user) return null;
    const assets = await claude.use('assets').catch(() => null);
    const uid = await user.id(); const owner = (await user.isOwner()) ?? false;
    C = { db, assets, user, uid, owner }; return C;
  } catch { return null; }
})();
let dbp; const MEMDB = { books: new Map(), orders: new Map() }; let semIDB = false;
function db0() { return dbp ||= new Promise((ok, no) => { const r = indexedDB.open('editora', 1); r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('orders', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
function idb() { return db0().catch(() => { semIDB = true; return null; }); }
async function tx(store, mode, fn) { const d = await idb();
  if (!d) { const m = MEMDB[store]; const st = { getAll: () => ({ result: [...m.values()] }), get: id => ({ result: m.get(id) }), put: v => { m.set(v.id, v); return {}; }, delete: id => { m.delete(id); return {}; } }; return fn(st).result; }
  return new Promise((ok, no) => { const t = d.transaction(store, mode); const s = t.objectStore(store); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); }
const L = { all: s => tx(s, 'readonly', st => st.getAll()).then(r => r || []), get: (s, id) => tx(s, 'readonly', st => st.get(id)), put: (s, v) => tx(s, 'readwrite', st => st.put(v)), del: (s, id) => tx(s, 'readwrite', st => st.delete(id)) };

const S = {
  async myBooks() { if (C) { const q = await withTimeout(C.db.collection('books').get()); return q.docs.map(d => ({ ...d.data(), id: d.id })); } return L.all('books').catch(() => []); },
  async getBook(id) { if (C) { const d = await withTimeout(C.db.doc('books/' + id).get()); return d.exists ? { ...d.data(), id } : null; } return L.get('books', id).catch(() => null); },
  async saveBook(b, pdfBlob, coverBlob) {
    if (C) {
      if (!C.assets) throw new Error('Só o dono (editor) pode enviar arquivos.');
      const up = async (blob, type, nome) => { if (blob.size > 20 * 1024 * 1024) throw new Error(`${nome} passa de 20 MB (limite desta versão). Comprima o arquivo e tente de novo.`);
        try { return (await withTimeout(C.assets.upload(blob, { type, folder: b.id }), 180000)).id; } catch (e) { throw new Error(`Falha ao enviar ${nome}: ${e?.message || e?.code || 'erro'}`); } };
      if (pdfBlob) b.pdfAsset = await up(pdfBlob, 'application/pdf', 'o PDF');
      if (coverBlob) b.coverAsset = await up(coverBlob, 'image/png', 'a capa');
      const { id, pdf, cover, ...doc } = b; await withTimeout(C.db.doc('books/' + id).set(JSON.parse(JSON.stringify(doc)))); return;
    }
    if (pdfBlob) b.pdf = pdfBlob; if (coverBlob) b.cover = coverBlob; await L.put('books', b);
  },
  async delBook(id) { if (C) return withTimeout(C.db.doc('books/' + id).delete()); return L.del('books', id); },
  // pedidos: cada comprador grava os SEUS em pedidos/<uid>; só o dono grava liberações em liberados/<uid>
  async myOrders() { if (C) { const d = await withTimeout(C.db.doc('pedidos/' + C.uid).get()); const lib = await S.myLib(); return ((d.exists && d.data().lista) || []).map(o => ({ ...o, status: lib[o.id] ? 'pago' : 'pendente', receipt: lib[o.id]?.receipt })); }
    const me = sessao()?.cpfHash; return (await L.all('orders')).filter(o => o.buyer === me); },
  async addOrder(o) { if (C) { const ref = C.db.doc('pedidos/' + C.uid); const d = await withTimeout(ref.get()); const lista = d.exists ? [...(d.data().lista || [])] : []; lista.push(o); await withTimeout(ref.set({ lista, cpfMask: o.buyerMask })); return; } await L.put('orders', o); },
  async myLib() { if (C) { const d = await withTimeout(C.db.doc('liberados/' + C.uid).get()); return (d.exists && d.data().itens) || {}; }
    const me = sessao()?.cpfHash; const r = {}; (await L.all('orders')).filter(o => o.buyer === me && o.status === 'pago').forEach(o => r[o.id] = { books: o.items, receipt: o.receipt }); return r; },
  async allOrders() { // dono
    if (C) { const [ps, ls_] = await Promise.all([withTimeout(C.db.collection('pedidos').get()), withTimeout(C.db.collection('liberados').get())]); const lib = {}; ls_.docs.forEach(d => lib[d.id] = d.data().itens || {});
      return ps.docs.flatMap(d => (d.data().lista || []).map(o => ({ ...o, buyerUid: d.id, buyerMask: d.data().cpfMask || o.buyerMask, status: lib[d.id]?.[o.id] ? 'pago' : 'pendente', receipt: lib[d.id]?.[o.id]?.receipt }))); }
    return L.all('orders'); },
  async confirm(o, receipt) {
    if (C) { const ref = C.db.doc('liberados/' + o.buyerUid); const d = await withTimeout(ref.get()); const itens = { ...((d.exists && d.data().itens) || {}) }; itens[o.id] = { receipt, books: o.items, paidAt: Date.now() }; await withTimeout(ref.set({ itens })); return; }
    await L.put('orders', { ...o, status: 'pago', receipt, paidAt: Date.now() });
  },
};
const FIXOS = ['crie-ebook-ia']; // sempre na frente, em qualquer lista
async function books() { let mine = []; try { mine = await S.myBooks(); } catch (e) { toast(e.message); } mine.sort((a, b) => (FIXOS.indexOf(b.id) + 1 ? 1e15 - FIXOS.indexOf(b.id) : b.created) - (FIXOS.indexOf(a.id) + 1 ? 1e15 - FIXOS.indexOf(a.id) : a.created)); if (mine.some(b => b.status === 'published')) return mine; const ids = new Set(mine.map(b => b.id)), oc = ls.get('ocultos', []); return [...mine, ...DEMOS.filter(d => !ids.has(d.id) && !oc.includes(d.id))]; }
async function book(id) { return (await S.getBook(id).catch(() => null)) || DEMOS.find(b => b.id === id); }
const urls = new Map();
function coverSrc(b) { if (b.coverAsset) return /^https?:/.test(b.coverAsset) ? b.coverAsset : '/_blob/' + b.coverAsset; if (!b.cover) return b.staticCover || ''; if (!urls.has(b.id + b.coverV)) urls.set(b.id + b.coverV, URL.createObjectURL(b.cover)); return urls.get(b.id + b.coverV); }
const pdfUrl = b => b.pdfAsset ? (String(b.pdfAsset).includes('/') ? 'sbpdf:' + b.pdfAsset : '/_blob/' + b.pdfAsset) : (b.pdf ? URL.createObjectURL(b.pdf) : '');
const temPdf = b => !!(b.pdfAsset || b.pdf);
const precoHtml = (b, cls = 'price') => b.promoDeCents ? `<span class="${cls} promo"><s>${brl(b.promoDeCents)}</s> ${brl(b.priceCents)}</span>` : `<span class="${cls}">${brl(b.priceCents)}</span>`;
const coverHtml = b => `<div class="cover">${b.promoDeCents ? '<span class="b-promo">PROMOÇÃO</span>' : ''}${coverSrc(b) ? `<img src="${esc(coverSrc(b))}" alt="">` : ''}</div>`;

// ---------- avaliações reais (1 voto por pessoa, só quem tem o livro) ----------
let NOTAS = {}, notasCache = null, notasT = 0;
async function notas(force) {
  if (!force && notasCache && Date.now() - notasT < 60000) return notasCache;
  const ag = {}; let minhas = {}; const soma = (v) => { for (const [k, n] of Object.entries(v || {})) if (n >= 1 && n <= 5) { (ag[k] ||= { s: 0, c: 0 }); ag[k].s += n; ag[k].c++; } };
  try {
    if (C) { const q = await withTimeout(C.db.collection('notas').get(), 8000); q.docs.forEach(d => { const v = d.data() || {}; if (d.id === C.uid) minhas = v; soma(v); }); }
    else { const all = ls.get('notasLocal', {}); Object.entries(all).forEach(([k, v]) => { if (k === sessao()?.cpfHash) minhas = v; soma(v); }); }
  } catch { }
  notasCache = { ag, minhas }; notasT = Date.now(); return notasCache;
}
async function avaliar(id, n) {
  if (C) { const ref = C.db.doc('notas/' + C.uid); const d = await withTimeout(ref.get()); const v = { ...(d.exists ? d.data() : {}) }; v[id] = n; await withTimeout(ref.set(v)); }
  else { const all = ls.get('notasLocal', {}); const k = sessao().cpfHash; all[k] = { ...(all[k] || {}), [id]: n }; ls.set('notasLocal', all); }
  notasCache = null;
}
const media = a => a ? a.s / a.c : 0;
const fmtNota = a => media(a).toFixed(1).replace('.', ',');
const estrelas = (m, cls = '') => `<span class="stars ${cls}" style="--p:${(m / 5 * 100).toFixed(0)}%" role="img" aria-label="${m.toFixed(1).replace('.', ',')} de 5 estrelas"></span>`;
const selo = b => { const a = NOTAS[b.id]; return a ? `<span class="nota"><b>★</b> ${fmtNota(a)} <i>(${a.c})</i></span>` : ''; };
const avaliarHtml = (id, atual, titulo) => `<div class="avaliar"><span>${titulo}</span><div class="av-est" role="radiogroup" aria-label="Sua nota">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= (atual || 0) ? 'on' : ''}" data-nota="${n}" data-id="${id}" aria-label="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>${atual ? `<small>Sua nota: ${atual}. Toque para mudar.</small>` : '<small>Toque nas estrelas. Sua nota aparece para todos.</small>'}</div>`;

// ---------- contas (CPF + senha, com hash, só neste navegador) ----------
const onlyDigits = s => String(s).replace(/\D/g, '');
function cpfValido(c) { c = onlyDigits(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false; const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; }
const mascara = c => { c = onlyDigits(c); return `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`; };
const mascaraEmail = e => { const [u, d] = String(e).split('@'); return (u || '').slice(0, 2) + '***@' + (d || ''); };
async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('editora:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const sessao = () => ls.get('sessao', null);
const FAIXAS = [[119, '', 'Promoção'], [499, '', 'Infantil (promoção)'], [990, 'https://mpago.la/1mM2YRg', 'Infantil e livros curtos'], [1490, 'https://mpago.la/1wpXRSw', 'Guias curtos (até 10 páginas)'], [1990, 'https://mpago.la/1XL5VQA', 'Guias práticos'], [2690, 'https://mpago.la/2M4yMj2', 'Guias profissionais e completos']];
const LOJA = 'https://editoradigital.github.io';
const normWhats = v => { let d = onlyDigits(v); if (d.length === 10 || d.length === 11) d = '55' + d; return /^55\d{10,11}$/.test(d) ? d : null; };
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
const fmtWhats = d => d ? `(${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}` : '';
const canalTxt = c => !c || c.canal === 'site' ? 'Só no site (Minha conta)' : c.canal === 'whatsapp' ? 'WhatsApp ' + fmtWhats(c.whatsapp) : 'E-mail ' + c.email;
async function getContato() { const s = sessao(); if (!s) return null;
  if (C) { try { const d = await withTimeout(C.db.doc(`data/users/${C.uid}/conta`).get()); return (d.exists && d.data().contato) || null; } catch { return null; } }
  return ls.get('contato:' + s.cpfHash, null); }
async function setContato(c) { const s = sessao(); if (!s) return; if (C) await withTimeout(C.db.doc(`data/users/${C.uid}/conta`).update({ contato: c })); else ls.set('contato:' + s.cpfHash, c); }
function lerEntrega(f) { const canal = (f.querySelector('input[name=canal]:checked') || {}).value || 'site';
  if (canal === 'whatsapp') { const w = normWhats(f.whats.value); if (!w) throw new Error('WhatsApp inválido. Use DDD + número, ex.: (62) 99999-1234.'); return { canal, whatsapp: w }; }
  if (canal === 'email') { const v = (f.querySelector('input[name=email]')?.value || f.querySelector('#lemail')?.value || '').trim().toLowerCase(); if (!emailOk(v)) throw new Error('E-mail inválido.'); return { canal, email: v }; }
  return { canal: 'site' }; }
const entregaHtml = (c, titulo = 'Como você quer receber seus livros?') => `<fieldset class="entrega"><legend>${titulo}</legend>
  <div class="ent-op">${[['email', 'E-mail'], ['site', 'Só no site']].map(([v, l]) => `<label><input type="radio" name="canal" value="${v}" ${((c?.canal === 'whatsapp' ? 'email' : c?.canal) || 'email') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
  <div class="ent-campo" data-c="email"><input name="email" type="email" inputmode="email" placeholder="Deixe em branco para usar o e-mail da conta" value="${esc(c?.email || '')}"></div>
  <p class="small muted">O livro sempre fica liberado em <b>Minha conta</b>. Usamos o contato só para avisar sobre seus pedidos.</p></fieldset>`;
let ouvinte = null; const pararOuvinte = () => { if (ouvinte) { try { ouvinte(); } catch { } ouvinte = null; } };
function ouvir(ref, cb) { pararOuvinte(); if (ref.onSnapshot) { let p = true; ouvinte = ref.onSnapshot(s => { if (p) { p = false; return; } cb(s); }, () => { }); } else { const chave = s => JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : s.exists && s.data()); let ult = null; ref.get().then(s => ult = chave(s)).catch(() => { });
    const t = setInterval(async () => { try { const s = await ref.get(), k = chave(s); if (ult !== null && k !== ult) { ult = k; cb(s); } else ult = k; } catch { } }, 4000); ouvinte = () => clearInterval(t); } }
const isDono = () => sessao()?.role === 'dono';
const cart = () => ls.get('carrinho', []);
function setCart(c) { ls.set('carrinho', c); $('#qtd').textContent = c.length; }

// ---------- capa gerada (canvas 800x1200) ----------
function gerarCapa(title, author, cat) {
  const cor = (CATS.find(c => c[0] === cat) || CATS[0])[2];
  const cv = document.createElement('canvas'); cv.width = 800; cv.height = 1200; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 800, 1200); gr.addColorStop(0, cor); gr.addColorStop(1, '#0b1220'); g.fillStyle = gr; g.fillRect(0, 0, 800, 1200);
  g.globalAlpha = .14; g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(650 - i * 40, 220 + i * 30, 260 - i * 35, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.fillStyle = '#fbbf24'; g.fillRect(70, 470, 120, 10);
  g.fillStyle = '#fff'; g.font = 'bold 74px system-ui,sans-serif'; let y = 580, line = '';
  for (const w of (title || 'Título do livro').split(/\s+/)) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > 660 && line) { g.fillText(line, 70, y); y += 86; line = w; } else line = t; } g.fillText(line, 70, y);
  g.font = '600 38px system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(author || 'Editora Digital', 70, 1110);
  g.font = '700 26px system-ui,sans-serif'; g.fillStyle = '#fbbf24'; g.fillText(catName(cat).toUpperCase(), 70, 130);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
async function lerImagem(file) { // reduz para 800x1200 (corta no centro), recusa formatos ruins
  if (file.type && !file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  let img; try { img = await createImageBitmap(file); } catch { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui abrir essa imagem. Tente uma foto em JPG ou PNG.')); i.src = URL.createObjectURL(file); }); } if (img.width < 300 || img.height < 400) throw new Error('Imagem pequena demais (mínimo 300×400).');
  const cv = document.createElement('canvas'); cv.width = 800; cv.height = 1200; const g = cv.getContext('2d');
  const s = Math.max(800 / img.width, 1200 / img.height); const w = img.width * s, h = img.height * s; g.drawImage(img, (800 - w) / 2, (1200 - h) / 2, w, h);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
async function lerPdf(file) {
  if (file.size > 50 * 1024 * 1024) throw new Error('O PDF passa de 50 MB.');
  const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()); if (head !== '%PDF-') throw new Error('Esse arquivo não é um PDF válido.');
  let pages = 0; try { const txt = new TextDecoder('latin1').decode(await file.arrayBuffer()); pages = (txt.match(/\/Type\s*\/Page(?!s)/g) || []).length; } catch { }
  return { blob: new Blob([file], { type: 'application/pdf' }), pages, name: file.name };
}
const linkMpOk = u => !u || /^https:\/\/([a-z0-9-]+\.)*(mercadopago\.com(\.[a-z]{2})?|mpago\.(la|li))(\/|$)/i.test(u.trim());

const IC = {
  casa: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/></svg>',
  menu: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  pdf: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  img: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  edit: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  link: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  ok: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
};
// ---------- layout ----------
function moldura() {
  $('#bcat').innerHTML = '<option value="">Todos</option>' + CATS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('');
  $('#strip').innerHTML = `<a href="#/publicar" class="bt-publicar so-cel">Publique seu livro</a><a href="#/">${IC.casa} Início</a><a href="#/catalogo">${IC.menu} Todos</a><a href="#/academia">Academia</a>${(window.__projAberto || isDono()) ? '<a href="/projeto/">Projeto arquitetônico</a>' : ''}<a href="/medicao-obra/">Medição de Obra</a><a href="#/catalogo?cat=infantil">Infantil</a>` + CATS.filter(c => c[0] !== 'infantil').map(c => `<a href="#/catalogo?cat=${c[0]}">${c[1]}</a>`).join('');
  marcarAba(location.hash || '#/');
  const s = sessao();
  $('#conta').innerHTML = s ? `<small>Olá, ${s.role === 'dono' ? 'dono' : 'cliente'}</small><b>Minha conta</b>` : '<small>Olá, faça login</small><b>Conta</b>';
  $('#conta').href = s ? (s.role === 'dono' ? '#/admin' : '#/conta') : '#/entrar';
  $('#adm').innerHTML = isDono() ? `<div class="admbar"><div class="wrap"><b>Modo dono</b><a href="#/">${IC.casa} Início</a><a href="#/admin">Painel</a><a href="#/projetos">Projetos</a><a href="#/admin/novo">+ Adicionar livro</a><a href="#/admin/pedidos">Pedidos</a><a href="#/admin/autores">Autores</a><a href="#/sair">Sair</a></div></div>` : '';
  $('#qtd').textContent = cart().length;
}
$('#busca').onsubmit = e => { e.preventDefault(); location.hash = `#/catalogo?q=${encodeURIComponent($('#bq').value)}&cat=${$('#bcat').value}`; };
$('#tema').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; ls.set('theme', d.dataset.theme); try { localStorage.setItem('theme', d.dataset.theme); } catch { } };

// ---------- páginas ----------
const R = {};
const SUB = { negocios: 'Vender mais e crescer', financas: 'Dinheiro organizado', produtividade: 'Foco e rotina', tecnologia: 'IA e o futuro do trabalho', agronegocio: 'Gestão no campo', saude: 'Bem-estar no dia a dia', engenharia: 'Obras sob controle', carreira: 'Currículo e entrevista', idiomas: 'Inglês no dia a dia', infantil: 'Histórias para ler juntos' };
const GRUPOS = [['Negócios e Dinheiro', 'Vender mais, organizar as finanças e crescer', ['negocios', 'financas']], ['Carreira, Estudos e Tecnologia', 'Emprego, idiomas, foco e inteligência artificial', ['carreira', 'idiomas', 'produtividade', 'tecnologia']], ['Profissões e Bem-estar', 'Obras, campo e saúde no dia a dia', ['engenharia', 'agronegocio', 'saude']]];
const cartao = b => `<a class="cartao" href="#/livro/${b.id}">${coverHtml(b)}<span class="etq">${catName(b.cat)}</span><strong>${esc(b.title)}</strong><span class="autor">${esc(b.author)}</span><span class="linha-preco">${precoHtml(b)}${selo(b)}</span></a>`;
const prateleira = (c, bs, extra = '', sub, link) => `<section class="prat ${extra}"><div class="prat-top"><div><h2>${c[1]}</h2><span>${sub ?? SUB[c[0]] ?? ''}</span></div><a href="${link || '#/catalogo?cat=' + c[0]}">Ver todos ›</a></div><div class="trilho2">${bs.map(cartao).join('')}</div></section>`;
R[''] = async () => {
  const meus = (await books()).filter(b => b.status === 'published' && !b.demo);
  if (!meus.length) return '<p class="empty muted">Em breve, novos e-books por aqui.</p>';
  const ICK = { lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>', cel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>', ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>', raio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>' };
  const adultos = GRUPOS.map(([nome, sub, cs]) => [nome, sub, cs, cs.flatMap(c => meus.filter(b => b.cat === c)).sort((x, y) => x.priceCents - y.priceCents)]).filter(g => g[3].length);
  const kids = meus.filter(b => b.cat === 'infantil').sort((x, y) => (y.promoDeCents ? 1 : 0) - (x.promoDeCents ? 1 : 0));
  // vitrine de entrada: primeiro os temas mais buscados, com preço de entrada; depois o resto
  const VIT1 = ['excel-na-pratica', 'curriculo-entrevista', 'ingles-dia-a-dia', 'renda-extra-internet', 'investir-do-zero', 'vendas-whatsapp', 'demo0', 'crie-ebook-ia'];
  const destaques = [...VIT1.map(id => meus.find(b => b.id === id)).filter(b => b && b.cat !== 'infantil'), ...adultos.flatMap(g => g[3].slice(0, 3))].filter((b, i, a) => a.indexOf(b) === i).slice(0, 8);
  const vit = b => `<a class="vbook" href="#/livro/${b.id}">${coverHtml(b)}<strong>${esc(b.title)}</strong>${precoHtml(b)}</a>`;
  const meio = adultos.length; const pr = ([nome, sub, cs, bs]) => prateleira([cs[0], nome], bs, '', sub, cs.length > 1 ? '#/catalogo' : undefined);
  return `${destaques.length > 2 ? `<section class="vitrine mini"><div class="aurora"><i></i><i></i><i></i></div><div class="v-top"><span class="live"><i></i> Destaques</span><a href="#/catalogo" class="v-all">Ver todos ›</a></div><div class="marquee"><div class="trilho">${destaques.map(vit).join('')}${destaques.map(vit).join('')}</div></div></section>` : ''}
  ${(window.__projAberto || isDono()) ? `<a class="hm-proj" href="/projeto/"><span class="hp-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-6h4v6"/></svg></span><span class="hp-tx"><b>Projeto arquitetônico</b><span>Desenhe sua casa no papel. A gente entrega o projeto no padrão da prefeitura da sua cidade.</span></span><span class="hp-bt">Começar</span></a>` : ''}
  ${adultos.slice(0, meio).map(pr).join('')}
  ${adultos.slice(meio).map(pr).join('')}
  ${kids.length ? `<div class="zona-kids"><div class="zk-tit">Espaço Infantil<span>Histórias ilustradas para ler com as crianças</span></div><div class="marquee kmq"><div class="trilho">${kids.map(cartao).join('')}${kids.map(cartao).join('')}</div></div><p style="margin:2px 0 8px"><a class="v-all2" href="#/catalogo?cat=infantil">Ver todas as histórias ›</a></p></div>` : ''}
  <section class="confia2"><div class="c2-tit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg> Compra segura</div><div class="c2-itens"><div>${ICK.lock}<span><b>Pagamento seguro</b>via Mercado Pago</span></div><div>${ICK.raio}<span><b>Liberação rápida</b>após a confirmação</span></div><div>${ICK.cel}<span><b>Leia em qualquer tela</b>celular, tablet, PC</span></div><div>${ICK.ok}<span><b>Conteúdo revisado</b>aprovado pela editora</span></div></div></section>`;
};
const gradeHtml = bs => `<div class="grid5">${bs.map(b => `<a class="book" href="#/livro/${b.id}">${coverHtml(b)}<div><strong>${esc(b.title)}</strong><div class="linha-preco">${precoHtml(b)}${selo(b)}</div>${b.demo ? '<span class="tag demo">DEMO</span>' : ''}</div></a>`).join('')}</div>`;
const listaHtml = bs => `<div class="list">${bs.map(b => `<div class="row"><a href="#/livro/${b.id}">${coverHtml(b)}</a><div><h3><a href="#/livro/${b.id}">${esc(b.title)}</a></h3><div class="small muted">${esc(b.author)} · ${catName(b.cat)} · eBook PDF</div>${selo(b)}${b.demo ? '<span class="tag demo">DEMONSTRAÇÃO</span>' : ''}<p class="small">${esc((b.desc || '').slice(0, 140))}${(b.desc || '').length > 140 ? '…' : ''}</p></div><div class="cta"><div class="price">${brl(b.priceCents)}</div>${b.demo ? '<span class="small muted">Não vendável</span>' : `<button class="btn buy" data-add="${b.id}">Adicionar ao carrinho</button>`}</div></div>`).join('')}</div>`;
const chaveVista = (modo) => `<span class="vista-bt"><button type="button" data-ver="grade" class="${modo === 'grade' ? 'on' : ''}" aria-label="Ver em grade">▦ Grade</button><button type="button" data-ver="lista" class="${modo === 'lista' ? 'on' : ''}" aria-label="Ver em lista">☰ Lista</button></span>`;
let livrosNaTela = [];
R.catalogo = async (p) => {
  const q = (p.get('q') || '').toLowerCase(), cat = p.get('cat') || '', ord = p.get('ord') || 'novos';
  const modo = p.get('ver') || ls.get('verCatalogo', 'grade'); ls.set('verCatalogo', modo);
  let bs = (await books()).filter(b => b.status === 'published' && (!cat || b.cat === cat) && (!q || (b.title + ' ' + b.author).toLowerCase().includes(q)));
  const cmp = { novos: (a, b) => (a.demo - b.demo) || ((FIXOS.indexOf(b.id) + 1 ? 1e15 : b.created) - (FIXOS.indexOf(a.id) + 1 ? 1e15 : a.created)), menor: (a, b) => a.priceCents - b.priceCents, maior: (a, b) => b.priceCents - a.priceCents, az: (a, b) => a.title.localeCompare(b.title, 'pt') }[ord] || (() => 0);
  bs = bs.sort(cmp);
  livrosNaTela = bs; const agrupar = !cat && !q && ord === 'novos';
  return `<section><h1>${cat ? catName(cat) : 'Livros'}${q ? ` · “${esc(q)}”` : ''}</h1>
  <form class="filtros" id="filtros"><select name="ord" aria-label="Ordenar por"><option value="novos">Ordenar por: novidades</option><option value="menor" ${ord === 'menor' ? 'selected' : ''}>Menor preço</option><option value="maior" ${ord === 'maior' ? 'selected' : ''}>Maior preço</option><option value="az" ${ord === 'az' ? 'selected' : ''}>A a Z</option></select>
  <select name="cat" aria-label="Gêneros"><option value="">Gêneros: todos</option>${CATS.map(c => `<option value="${c[0]}" ${cat === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</select>
  <input name="q" placeholder="Pesquisar" value="${esc(p.get('q') || '')}"><button class="btn sm" aria-label="Pesquisar"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg></button></form>
  <div class="vista"><span class="small muted">${bs.length} livro(s)</span>${chaveVista(modo)}</div>
  <div id="zonaLivros">${!bs.length ? '<p class="empty muted">Nenhum livro encontrado.</p>' : agrupar ? CATS.map(c => [c, bs.filter(b => b.cat === c[0])]).filter(([, x]) => x.length).map(([c, x]) => `<h3 class="grp">${c[1]} <span>${x.length}</span></h3>${modo === 'lista' ? listaHtml(x) : gradeHtml(x)}`).join('') : (modo === 'lista' ? listaHtml(bs) : gradeHtml(bs))}</div></section>`;
};
R.livro = async (p, id) => {
  const b = await book(id); if (!b || (b.status !== 'published' && !isDono())) return '<p class="empty">Livro não encontrado.</p>';
  const desc = esc(b.desc || 'Sem descrição.'); const s = sessao(); const nt = await notas(); const ag = nt.ag[b.id];
  const podeAvaliar = s && s.role !== 'dono' && !b.demo && await temAcesso(s, b.id);
  const jaTem = !!podeAvaliar;
  return `<section class="pdp2">
  <div class="p-topo">${coverHtml(b)}
    <div class="p-info"><span class="p-cat">${catName(b.cat)}</span><h1>${esc(b.title)}</h1>${b.subtitle ? `<p class="p-sub">${esc(b.subtitle)}</p>` : ''}
      <div class="p-meta"><span>eBook PDF</span>${b.pages ? `<span>${b.pages} páginas</span>` : ''}<span>${esc(b.author)}</span></div>
      ${ag ? `<div class="p-aval">${estrelas(media(ag))}<b>${fmtNota(ag)}</b><span>${ag.c} ${ag.c === 1 ? 'avaliação' : 'avaliações'}</span></div>` : ''}
      <div class="p-preco">${precoHtml(b, 'pp')}${b.promoDeCents ? '<span class="p-promo">Em promoção</span>' : ''}</div></div></div>
  <div class="p-acoes">${b.demo ? '<span class="tag demo">DEMONSTRAÇÃO — não está à venda</span>' : jaTem ? `<a class="btn buy" href="#/ler/${b.id}">Você já tem este livro · Ler agora</a>` : `<button class="btn buy" data-buy="${b.id}">Comprar agora</button><button class="btn vidro2" data-add="${b.id}">Adicionar ao carrinho</button><a class="btn zap" target="_blank" rel="noopener" href="${esc('https://wa.me/?text=' + encodeURIComponent(b.title + ' — e-book por ' + brl(b.priceCents) + '\n' + LOJA + '/livro/' + b.id + '/'))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.6a8.2 8.2 0 0 1-12.1 7.2L4 20l1.3-3.7A8.2 8.2 0 1 1 20 11.6z"/><path d="M9 8.6c.2 1.7 1.6 4.4 4.9 5.9l1.3-1.2 1.9.9-.4 1.6c-3.6.3-8.6-3.4-8.6-7.6l1.5-.6.9 1.8z"/></svg>Compartilhar</a>`}</div>
  <p class="p-nota small muted">Acesso liberado na sua conta assim que o pagamento for confirmado.</p>
  ${podeAvaliar ? avaliarHtml(b.id, nt.minhas[b.id], 'O que você achou deste livro?') : ''}
  <div class="p-sobre"><div class="p-sobre-tit"><h3>Sobre este livro</h3><button class="mega-bt" data-falar="pdesc" data-livro="${esc(b.id)}" data-titulo="${esc(b.title)}" aria-label="Ouvir a descrição">${Voz.MEGA}</button></div><div class="p-desc" id="pdesc">${desc}</div>${(b.desc || '').length > 220 ? '<button class="lnk2" id="lermais">Ler mais ▾</button>' : ''}</div>${(b.bonus || []).length ? `<div class="p-bonus"><b>🎁 Bônus inclusos</b><ul>${b.bonus.map(x => `<li>${esc(x.nome)}</li>`).join('')}</ul><span class="small muted">Liberados junto com o livro, em Minha conta.</span></div>` : ''}
  ${isDono() ? `<div class="card" style="border:2px solid #f59e0b;margin-top:14px"><b>Opções do dono</b><div class="dono-acoes">${temPdf(b) ? `<a class="btn buy" href="#/ler/${b.id}">Ler livro completo</a>` : ''}<a class="btn" href="#/admin/editar/${b.id}">${IC.edit} Editar</a><button class="btn ghost" data-del="${b.id}">Excluir livro</button></div></div>` : ''}</section>`;
};
R.carrinho = async () => {
  const ids = cart(); const bs = (await Promise.all(ids.map(book))).filter(Boolean);
  if (!bs.length) return '<section class="empty"><h1>Seu carrinho está vazio</h1><a class="btn" href="#/catalogo">Ver livros</a></section>';
  const total = bs.reduce((s, b) => s + b.priceCents, 0);
  return `<section><h1>Carrinho</h1><div class="list">${bs.map(b => `<div class="row"><div>${coverHtml(b)}</div><div><h3>${esc(b.title)}</h3><div class="price">${brl(b.priceCents)}</div></div><div class="cta"><button class="btn ghost sm" data-rm="${b.id}">Remover</button></div></div>`).join('')}</div>
  <div class="buybox" style="max-width:360px;margin-top:16px"><div>Total: <span class="price" style="font-size:1.5rem">${brl(total)}</span></div><button class="btn buy" id="fechar">Finalizar compra</button></div></section>`;
};
let pixAuto = null; // gera o Pix sozinho uma vez ao abrir o pedido
R.pagar = async (p, id) => {
  const s = sessao(); const o = s && (await S.myOrders()).find(x => x.id === id); if (!o) return '<p class="empty">Pedido não encontrado.</p>';
  const bs = (await Promise.all(o.items.map(book))).filter(Boolean);
  if (o.status === 'pago') return `<section class="pedido ok"><div class="selo-ok">✓</div><h1>Pagamento confirmado!</h1><p class="muted">Pedido ${o.id.slice(-6).toUpperCase()} · ${brl(o.totalCents)}. Seus livros já estão liberados:</p>
    ${bs.map(b => `<div class="lib-item">${coverHtml(b)}<div><b>${esc(b.title)}</b><div class="acoes"><a class="btn buy sm" href="#/ler/${b.id}">Ler agora</a><button class="btn ghost sm" data-dl="${b.id}">Baixar PDF</button>${bonusBt(b)}</div></div></div>`).join('')}
    <p><a href="#/conta">Ir para minha biblioteca →</a></p></section>`;
  if (C) ouvir(C.db.doc('liberados/' + C.uid), snap => { if (snap.exists && snap.data().itens?.[id]) { toast('Pagamento confirmado! Seu livro foi liberado.'); render(); } });
  const contato = o.contato || await getContato();
  if (pixAuto !== o.id) { pixAuto = o.id; setTimeout(() => { const bt = document.getElementById('pixbt'), bx = document.getElementById('pixbox'); if (bt && bx && bx.hidden && location.hash === '#/pagar/' + o.id) gerarPix(o.id, bt); }, 0); }
  return `<section class="pedido"><h1>Pedido ${o.id.slice(-6).toUpperCase()}</h1><div class="aguarda"><span class="pulso"></span><div><b>Aguardando pagamento</b><span class="small muted">Esta tela atualiza sozinha. Assim que o pagamento for confirmado, o livro aparece aqui.</span></div></div>
  <ol class="steps"><li><span>Copie o <b>código Pix</b> abaixo (ou leia o QR Code).</span></li><li><span>Cole no app do <b>seu banco</b>: Nubank, Caixa, Itaú, Inter, qualquer um.</span></li><li><span>O livro é liberado aqui sozinho, em segundos, e fica em <b>Minha conta</b>.</span></li></ol>
  ${bs.map(b => `<div class="pg-item">${coverHtml(b)}<div><b>${esc(b.title)}</b><div class="price">${brl(b.priceCents)}</div></div></div>`).join('')}
  <button class="btn buy" id="pixbt" style="width:100%;margin:10px 0 6px" onclick="gerarPix('${esc(o.id)}', this)">Pagar ${brl(bs.reduce((s, b) => s + b.priceCents, 0))} com Pix · qualquer banco</button>
  <div id="pixbox" hidden></div>
  <button class="btn ghost" style="width:100%;margin:0 0 4px" onclick="pagarMP('${esc(o.id)}', this)">Pagar com cartão de crédito</button>
  <p class="small muted" style="text-align:center;margin:0 0 10px">Cartão pelo Mercado Pago. Não precisa ter conta no Mercado Pago.</p>
  <div id="mpLinks" hidden>${bs.map(b => b.mpLink ? `<a class="btn sm" href="${esc(b.mpLink)}" target="_blank" rel="noopener">Pagar ${esc(b.title)}</a>` : '').join(' ')}</div>
  <div class="card ent-resumo"><span class="small muted">Aviso de liberação por:</span><b>${esc(canalTxt(contato))}</b><a class="small" href="#/conta">alterar</a></div></section>`;
};
window.gerarPix = async (id, btn) => {
  const box = document.getElementById('pixbox'); const k = 'pix:' + id;
  let px = null; try { px = JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { }
  if (!px || new Date(px.expira) < new Date(Date.now() + 60000)) {
    btn.disabled = true; const t = btn.textContent; btn.textContent = 'Gerando o Pix…';
    try { const { data, error } = await window.__sb.functions.invoke('mp-pix', { body: { pedido: id } });
      if (error || !data?.codigo) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui gerar o Pix agora.'); }
      px = data; try { sessionStorage.setItem(k, JSON.stringify(px)); } catch { }
    } catch (x) { btn.disabled = false; btn.textContent = t; toast(x.message + ' Tente pelo cartão ou de novo em instantes.'); return; }
    btn.disabled = false; btn.textContent = t;
  }
  const hora = new Date(px.expira).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  box.hidden = false; box.className = 'card pixbox';
  box.innerHTML = `${px.qr ? `<img class="pix-qr" alt="QR Code do Pix" src="data:image/png;base64,${px.qr}">` : ''}
    <b>Pix copia e cola</b><textarea readonly rows="3" class="pix-cod">${esc(px.codigo)}</textarea>
    <button class="btn buy" type="button" id="pixcopiar">Copiar código Pix</button>
    <p class="small muted">Abra o app do seu banco → Pix → <b>Pix copia e cola</b> → cole o código. Vale até ${hora}.</p>
    <div class="aguarda"><span class="pulso"></span><div><b>Aguardando o pagamento</b><span class="small muted">Quando o Pix cair, esta tela libera o livro sozinha.</span></div></div>`;
  document.getElementById('pixcopiar').onclick = async () => { try { await navigator.clipboard.writeText(px.codigo); toast('Código Pix copiado! Agora cole no app do seu banco.'); } catch { const ta = box.querySelector('textarea'); ta.select(); document.execCommand('copy'); toast('Código copiado.'); } };
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
window.pagarMP = async (id, btn) => {
  btn.disabled = true; const t = btn.textContent; btn.textContent = 'Abrindo o Mercado Pago…';
  try { const { data, error } = await window.__sb.functions.invoke('mp-pagar', { body: { pedido: id } });
    if (error || !data?.url) throw new Error(data?.error || 'indisponível'); location.href = data.url;
  } catch (x) { btn.disabled = false; btn.textContent = t; const l = document.getElementById('mpLinks'); if (l && l.textContent.trim()) { l.hidden = false; toast('Use o link de pagamento abaixo.'); } else toast('Não consegui abrir o pagamento agora. Tente de novo.'); }
};
// link "Comprar agora" das páginas do Google: põe o livro no carrinho e vai direto para o pagamento
R.comprar = async (p, id) => {
  const b = id && await book(id).catch(() => null);
  if (!b || b.demo || b.status !== 'published') { location.replace('#/livro/' + (id || '')); return ''; }
  const s = sessao(); if (s && s.role !== 'dono' && await temAcesso(s, id).catch(() => false)) { location.replace('#/ler/' + id); return ''; }
  const c = cart(); if (!c.includes(id)) c.push(id); setCart(c); location.replace('#/finalizar'); return '';
};
let criando = false;
R.finalizar = async () => {
  const s = sessao(); if (!s) { ls.set('voltar', '#/finalizar'); location.replace('#/entrar'); return ''; }
  const bs = (await Promise.all(cart().map(book))).filter(b => b && !b.demo && b.status === 'published');
  if (!bs.length) { location.replace('#/conta'); return ''; }
  if (criando) return ''; criando = true;
  try {
    const contato = await getContato();
    const o = { id: uid(), items: bs.map(b => b.id), totalCents: bs.reduce((x, b) => x + b.priceCents, 0), status: 'pendente', buyer: s.cpfHash, buyerMask: s.cpfMask, created: Date.now(), contato: contato || { canal: 'site' } };
    await S.addOrder(o); setCart([]); location.replace('#/pagar/' + o.id);
  } catch (x) { toast('Não foi possível criar o pedido: ' + x.message); } finally { criando = false; }
  return '<p class="empty muted">Criando seu pedido…</p>';
};
R.entrar = async () => {
  const temDono = C ? true : !!ls.get('dono', null);
  const compra = (ls.get('voltar', '') || '').startsWith('#/finalizar');
  return `<form class="form card" id="login"><h1>${compra ? 'Falta pouco!' : 'Entrar ou criar conta'}</h1>${compra ? '<p class="muted" style="margin-top:-6px">Entre ou crie sua conta para receber o seu livro.</p>' : ''}${C?.owner ? '<div class="alert">Você é o dono desta loja: depois de entrar, cai direto no painel.</div>' : ''}${temDono ? '' : ''}
  ${compra ? '' : '<div class="modo-login" role="tablist"><button type="button" class="on" data-modo="email" role="tab">Entrar com e-mail</button><button type="button" data-modo="cpf" role="tab">Entrar com CPF</button></div>'}
  <label for="lemail" id="lblid">E-mail</label><input id="lemail" name="lemail" type="text" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="seuemail@exemplo.com" required>
  <label for="senha">Senha</label><input id="senha" type="password" autocomplete="current-password" minlength="6" required>
  <div id="blocoEnt">${C?.owner || compra ? '' : entregaHtml(null)}</div>
  <div class="alert err" id="lerr" hidden></div><button class="btn buy">${compra ? 'Continuar para o pagamento' : 'Continuar'}</button><p class="small muted" id="dicaLogin">${compra ? 'Primeira compra? Sua conta é criada com essa senha. Depois é só pagar com Pix ou cartão.' : 'Se o e-mail ainda não tem conta, ela é criada com essa senha.'}</p><p><a href="#/esqueci">Esqueci minha senha</a></p></form>`;
};
const EMPRESA = { nome: 'Editora Digital', razao: '', cnpj: '66.439.729/0001-77', endereco: '', email: '' };
function rodapeLegal() { const el = document.getElementById('ftrLegal'); if (!el) return;
  el.textContent = [EMPRESA.nome, EMPRESA.razao, 'CNPJ ' + EMPRESA.cnpj, EMPRESA.endereco, EMPRESA.email].filter(Boolean).join(' · ') + ' · © ' + new Date().getFullYear(); }
setTimeout(rodapeLegal, 0);
const contatoTxt = () => `pela página <a href="#/contato">Fale conosco</a>` + (EMPRESA.email ? ` ou pelo e-mail <a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a>` : '');
R.termos = async () => `<section class="card legal"><h1>Termos de compra e trocas</h1>
<p>Este site é operado por ${EMPRESA.nome}${EMPRESA.razao ? ' (' + EMPRESA.razao + ')' : ''}, CNPJ ${EMPRESA.cnpj}${EMPRESA.endereco ? ', ' + EMPRESA.endereco : ''}.</p>
<h2>Produtos</h2><p>Vendemos livros digitais (e-books em PDF). Após a aprovação do pagamento, o livro fica disponível em <b>Minha conta</b>, para ler no site e baixar.</p>
<h2>Pagamento</h2><p>Os pagamentos são processados pelo Mercado Pago (Pix, cartão e outras formas disponíveis). Não temos acesso aos dados do seu cartão.</p>
<h2>Direito de arrependimento</h2><p>Art. 49 do Código de Defesa do Consumidor (Lei 8.078/1990) e Decreto 7.962/2013. Para pedir o cancelamento e o reembolso, fale conosco ${contatoTxt()}, informando o e-mail da conta e o número do pedido.</p>
<h2>Uso dos livros</h2><p>Os livros são para uso pessoal. Não é permitido revender, copiar ou distribuir o conteúdo sem autorização.</p>
<h2>Público</h2><p>O cadastro e as compras são destinados a <b>maiores de 18 anos</b>. Livros infantis devem ser adquiridos por pais ou responsáveis, que acompanham a leitura das crianças.</p>
<h2>Conteúdo educativo</h2><p>Os guias têm caráter educativo e não substituem orientação de profissionais (saúde, finanças, direito, engenharia).</p>
<h2>Atendimento</h2><p>Dúvidas, problemas ou reclamações: ${contatoTxt()}.</p></section>`;
R.privacidade = async () => `<section class="card legal"><h1>Política de privacidade</h1>
<p>Respeitamos a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>
<h2>Quais dados coletamos</h2><ul><li>E-mail e senha (a senha é guardada de forma criptografada).</li><li>CPF, para identificar o comprador.</li><li>Para autores: nome que aparece na loja e chave Pix, para pagar a parte das vendas.</li><li>Para o projeto arquitetônico: nome e CPF do proprietário, WhatsApp, endereço do lote e a foto do rascunho. Usamos só para fazer o projeto e o carimbo exigido pela prefeitura, e só você e o engenheiro veem.</li><li>Pedidos, livros comprados e avaliações.</li></ul>
<h2>Para que usamos</h2><p>Para criar sua conta, liberar os livros comprados, prestar atendimento e cumprir obrigações legais. Não vendemos nem compartilhamos seus dados para publicidade.</p>
<h2>Com quem compartilhamos</h2><p>Mercado Pago (processamento do pagamento) e nossos provedores de hospedagem e banco de dados (GitHub Pages, Netlify e Supabase), apenas para o funcionamento da loja.</p>
<h2>Crianças</h2><p>O site não coleta dados de crianças. As contas são de adultos responsáveis.</p>
<h2>Seus direitos</h2><p>Você pode pedir acesso, correção ou exclusão dos seus dados ${contatoTxt()}.</p></section>`;
R.sair = async () => { try { await window.__sbSair?.(); } catch { } ls.set('sessao', null); try { localStorage.removeItem('sessao'); } catch { } if (C) { try { await C.db.doc(`data/users/${C.uid}/conta`).update({ logado: false }); } catch { } } location.hash = '#/'; return ''; };
R.esqueci = async () => `<form class="form card" id="fesq"><h1>Recuperar senha</h1><p class="muted">Digite o e-mail da sua conta. Vamos enviar um link para você criar uma senha nova.</p>
  <label for="resq">E-mail</label><input id="resq" type="email" inputmode="email" autocomplete="email" required>
  <div class="alert err" id="eesq" hidden></div><button class="btn buy">Enviar link</button><p class="small muted">Não chegou? Confira a caixa de spam e as promoções.</p></form>`;
R['nova-senha'] = async () => `<form class="form card" id="fnova"><h1>Criar senha nova</h1>
  <label for="ns1">Senha nova</label><input id="ns1" type="password" autocomplete="new-password" minlength="6" required>
  <label for="ns2">Repita a senha</label><input id="ns2" type="password" autocomplete="new-password" minlength="6" required>
  <div class="alert err" id="enova" hidden></div><button class="btn buy">Salvar senha</button></form>`;
R.conta = async () => {
  const s = sessao(); if (!s) { location.hash = '#/entrar'; return ''; }
  const os = (await S.myOrders()).sort((a, b) => b.created - a.created);
  const pagos = [...new Set(os.filter(o => o.status === 'pago').flatMap(o => o.items))]; const bs = (await Promise.all(pagos.map(book))).filter(Boolean);
  const contato = await getContato();
  const temEnvios = await (window.__autTem ? window.__autTem().catch(() => false) : false);
  const mpc = s.role !== 'dono' && window.__mpPill ? await window.__mpPill('conta').catch(() => '') : '';
  return `${mpc ? `<div class="mp-topo">${mpc}</div>` : ''}<section><h1>Minha conta</h1><div class="conta-bar"><span class="small muted">${/@/.test(s.cpfMask || '') ? '' : 'CPF '}${esc(s.cpfMask)}</span>${s.role === 'dono' ? '<a class="btn sm ghost" href="#/admin">Painel do dono</a>' : ''}${temEnvios ? '<a class="btn sm ghost" href="#/meus-livros">Meus livros publicados</a>' : ''}${window.__projAberto || s.role === 'dono' ? '<a class="btn sm ghost" href="/projeto/#/meus">Projeto arquitetônico</a>' : ''}<a class="btn sm sair" href="#/sair">Sair da conta</a></div>
  <form class="card" id="fent">${entregaHtml(contato, 'Receber avisos de liberação por')}<button class="btn sm">Salvar preferência</button></form><h2>Minha biblioteca</h2>
  ${bs.length ? `<div class="bib">${bs.map(b => `<div class="book">${coverHtml(b)}<strong>${esc(b.title)}</strong><div class="acoes"><a class="btn sm" href="#/ler/${b.id}">Ler</a><button class="btn ghost sm" data-dl="${b.id}">Baixar PDF</button>${bonusBt(b)}</div></div>`).join('')}</div>` : '<p class="muted">Nenhum livro liberado ainda.</p>'}
  <h2>Pedidos</h2><table class="tbl"><tr><th>Pedido</th><th>Total</th><th>Status</th><th></th></tr>${os.map(o => `<tr><td>${o.id.slice(-6).toUpperCase()}</td><td>${brl(o.totalCents)}</td><td>${o.status === 'pago' ? 'Pago ✓' : 'Aguardando'}</td><td><a href="#/pagar/${o.id}">ver</a></td></tr>`).join('') || '<tr><td colspan="4">Nenhum pedido.</td></tr>'}</table></section>`;
};
R.ler = async (p, id) => {
  const s = sessao(); const b = await book(id); if (!b) return '<p class="empty">Livro não encontrado.</p>';
  const previa = !(s && await temAcesso(s, id));
  if (previa) return `<section class="card" style="text-align:center"><h1 style="font-size:1.2rem">${esc(b.title)}</h1><p class="muted">Para ler e ouvir este livro, é só comprar. Ele fica liberado na sua conta para sempre.</p><a class="btn buy" href="#/livro/${b.id}">Ver o livro · ${brl(b.priceCents)}</a></section>`;
  const comprar = `<button class="btn buy sm" data-buy="${b.id}">Comprar por ${brl(b.priceCents)}</button>`;
  return `<section class="ler"><h1 style="font-size:1.2rem;margin:6px 0">${esc(b.title)}</h1>${s && s.role === 'dono' ? '<div class="alert">Modo dono: leitura liberada para revisão. Nada é cobrado.</div>' : ''}
  ${previa ? '<div class="alert">Amostra grátis: leia e ouça o 1º capítulo. Compre para ter o livro inteiro.</div>' : ''}
  <div class="ler-bar"><span id="lerinfo" class="small muted">Abrindo o livro…</span><div class="ler-acoes"><button class="btn ghost sm mega" id="vozbtn" disabled aria-label="Ouvir o livro">${Voz.MEGA}<span>Ouvir</span></button>${previa ? comprar : `<button class="btn ghost sm" data-dl="${b.id}">Baixar PDF</button>${bonusBt(b)}`}</div></div>
  <div class="leitor2" id="leitor" data-src="${esc(previa ? 'sbprev:' + b.id : pdfUrl(b))}" data-livro="${esc(b.id)}" data-preco="${esc(brl(b.priceCents))}" data-desc="${esc((b.title || '') + '. ' + (b.desc || ''))}"${previa ? ' data-previa="1"' : ''}><div class="carregando"><span class="pulso"></span> Carregando páginas…</div></div>
  ${previa ? `<div class="fim-amostra" id="fimAmostra" hidden><b>Fim da amostra grátis</b><p class="small muted">Continue lendo e ouvindo o livro inteiro, com acesso para sempre na sua conta.</p><button class="btn buy" data-buy="${b.id}">Comprar por ${brl(b.priceCents)}</button></div>` : ''}
  ${!previa && s.role !== 'dono' && !b.demo ? avaliarHtml(b.id, (await notas()).minhas[b.id], 'Terminou a leitura? Avalie este livro') : ''}</section>`;
};
let pdfjsP = null;
async function abrirLeitor(el) {
  try {
    pdfjsP ||= import('./pdfjs/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.js', document.baseURI).href; return m; });
    const pdfjs = await pdfjsP;
    const r = await fetch(el.dataset.src); if (!r.ok) throw new Error('arquivo não encontrado');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise;
    const previa = !!el.dataset.previa; let ate = doc.numPages, pronto = null;
    if (previa) { pronto = Voz.montar(await Voz.extrair(doc), true); ate = pronto.fim; }
    const info = $('#lerinfo'); if (info) info.textContent = previa ? `Amostra: ${ate} páginas` : `${doc.numPages} páginas · role para ler`;
    el.innerHTML = '';
    if (!previa && window.Progresso) book(el.dataset.livro).then(bk => bk && Progresso.iniciar(el, bk, ate)).catch(() => { });
    const bar = $('.ler-bar'); if (bar && $('#vozbtn')) Voz.player({ bar, el, doc, livro: el.dataset.livro, previa, precoTxt: el.dataset.preco, pronto, desc: el.dataset.desc || '' });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (let i = 1; i <= ate; i++) {
      if (!document.body.contains(el)) return;
      const pg = await doc.getPage(i); const v1 = pg.getViewport({ scale: 1 });
      const vp = pg.getViewport({ scale: (el.clientWidth || 360) / v1.width * dpr });
      const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.className = 'pagina';
      el.appendChild(c); await pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
    const fa = $('#fimAmostra'); if (fa) fa.hidden = false;
  } catch (x) { el.innerHTML = `<div class="alert err">Não consegui abrir o livro aqui (${esc(x.message || 'erro')}). Use o botão Baixar PDF.</div>`; }
}
const bonusBt = b => (b.bonus || []).map(x => `<button class="btn ghost sm bonus-bt" data-bonus="${esc(b.id)}" data-arq="${esc(x.arquivo)}" data-nome="${esc(x.nome)}">🎁 ${esc(x.nome)}</button>`).join('');
async function baixarBonus(id, arq, nome) {
  try { toast('Preparando o bônus…'); const r = await fetch('sbpdf:' + id + '/' + arq); const blob = await r.blob(); const u = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = u; a.download = nome.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  } catch { toast('Não foi possível baixar o bônus agora.'); } }
async function baixar(b) {
  try { toast('Preparando o download…'); const r = await fetch(pdfUrl(b)); const blob = await r.blob(); const u = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = u; a.download = b.pdfName || (b.title + '.pdf'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  } catch { toast('Não foi possível baixar agora.'); } }
async function temAcesso(s, id) { if (s.role === 'dono') return true; return Object.values(await S.myLib()).some(x => (x.books || []).includes(id)); }

// ----- painel do dono -----
const soDono = () => { if (!isDono()) { location.hash = '#/entrar'; return false; } return true; };
R.admin = async (p, sub, id) => {
  if (!soDono()) return '';
  if (sub === 'novo' || sub === 'editar') return formLivro(sub === 'editar' ? await book(id) : null);
  if (sub === 'pedidos') return painelPedidos();
  const bs = await books(); const os = await S.allOrders().catch(e => { toast(e.message); return []; });
  const pend = os.filter(o => o.status === 'pendente').length, receita = os.filter(o => o.status === 'pago').reduce((s, o) => s + o.totalCents, 0);
  const semLink = bs.filter(b => !b.demo && !b.mpLink).length;
  const filaAut = await (window.__autFila ? window.__autFila().catch(() => 0) : 0); const msgN = await (window.__msgNovas ? window.__msgNovas().catch(() => 0) : 0);
  const item = b => `<div class="adm-item">${coverHtml(b)}<div class="adm-info"><b>${esc(b.title)}</b>
      <div class="adm-tags"><span class="st ${b.status === 'published' ? 'on' : 'off'}">${b.demo ? 'Exemplo' : b.status === 'published' ? 'Na loja' : 'Rascunho'}</span><span>${brl(b.priceCents)}</span><span>${b.pages || '?'} pág.</span>${b.demo ? '' : `<span class="ok">Pagamento MP automático${b.mpLink ? ' + link' : ''}</span>`}</div>
      <div class="adm-bt">${temPdf(b) ? `<a class="btn sm buy" href="#/ler/${b.id}">Ler</a>` : ''}<a class="btn sm" href="#/admin/editar/${b.id}">Editar</a><button class="btn sm ghost mega-bt2" data-falar-livro="${b.id}" aria-label="Ouvir a descrição">${Voz.MEGA}</button>${b.demo ? '' : `<button class="btn sm ghost" data-pub="${b.id}">${b.status === 'published' ? 'Tirar da loja' : 'Publicar'}</button>`}<button class="btn sm ghost perigo" data-del="${b.id}">Excluir</button></div></div></div>`;
  const grupos = CATS.map(c => [c, bs.filter(b => b.cat === c[0])]).filter(([, x]) => x.length);
  return `<section class="adm"><h1>Painel do dono</h1><div class="conta-bar"><span class="small muted">Você entrou como dono</span><a class="btn sm ghost" href="#/conta">Minha biblioteca</a><a class="btn sm sair" href="#/sair">Sair da conta</a></div>
  <div class="adm-kpis"><div><small>Livros</small><b>${bs.length}</b></div><div><small>Pedidos aguardando</small><b>${pend}</b></div><div><small>Vendido</small><b>${brl(receita)}</b></div></div>
  
  <div class="adm-acoes"><a class="btn buy" href="#/admin/novo">+ Adicionar livro</a><a class="btn ghost" href="#/admin/pedidos">Pedidos (${pend})</a><a class="btn ${filaAut ? 'buy' : 'ghost'}" href="#/admin/autores">Autores${filaAut ? ` (${filaAut} na fila)` : ''}</a><a class="btn ${msgN ? 'buy' : 'ghost'}" href="#/admin/mensagens">Mensagens${msgN ? ` (${msgN} novas)` : ''}</a></div>
  ${grupos.map(([c, x]) => `<h3 class="grp">${c[1]} <span>${x.length}</span></h3><div class="adm-lista">${x.map(item).join('')}</div>`).join('') || '<p class="muted">Nenhum livro ainda.</p>'}</section>`;
};
function formLivro(b) {
  if (b && (b.demo || b.author === 'Exemplo')) b = { ...b, author: b.author === 'Exemplo' ? 'Editora Digital' : b.author, desc: /demonstração/i.test(b.desc || '') ? '' : b.desc };
  const v = k => esc(b?.[k] ?? ''); const capa = b ? coverSrc(b) : '';
  return `<section class="ed"><p><a href="#/admin">← Painel</a></p><h1>${b ? 'Editar livro' : 'Novo livro'}</h1>
  <form id="flivro" data-id="${b?.id || ''}"><input type="hidden" name="cm" value="${b ? 'keep' : 'gen'}">
  <div class="ed-top">
    <div class="ed-capa"><div class="cover"><img id="prev" alt="Capa" src="${esc(capa)}"></div>
      <label class="btn sm">${IC.img} ${b ? "Trocar imagem" : "Escolher imagem"}<input type="file" name="capa" accept="image/*" hidden></label>
      <button type="button" class="lnk" id="gerar">ou gerar capa automática</button></div>
    <div class="ed-campos">
      <label>Título</label><input name="titulo" value="${v('title')}" required minlength="3" maxlength="140" placeholder="Nome do livro">
      <div class="ed-2"><div><label>Preço (R$)</label><input name="price" required inputmode="decimal" placeholder="Ex.: 24,90" value="${((b ? b.priceCents : 1990) / 100).toFixed(2).replace('.', ',')}"><span class="small muted">Qualquer valor. O cliente paga exatamente este preço.</span></div>
      <div><label>Categoria</label><select name="cat">${CATS.map(c => `<option value="${c[0]}" ${b?.cat === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</select></div></div>
    </div>
  </div>
  <div class="ed-linha"><span class="ed-ic">${IC.pdf}</span><div class="ed-txt"><b>Arquivo PDF</b><span id="tpdf" class="small muted">${b && temPdf(b) ? esc(b.pdfName || 'PDF anexado') : 'Nenhum arquivo'}</span></div><label class="btn sm ghost">${b && temPdf(b) ? 'Trocar' : 'Anexar'}<input type="file" name="pdf" accept="application/pdf,.pdf" hidden></label></div>
  <div class="ed-linha"><span class="ed-ic">${IC.link}</span><div class="ed-txt"><b>Link de pagamento</b><input name="mp" inputmode="url" placeholder="Cole o link do Mercado Pago" value="${esc(b?.mpLink || (FAIXAS.find(f => f[0] === (b ? b.priceCents : 1990)) || [])[1] || '')}"><span class="small muted">Preenchido sozinho conforme a faixa de preço.</span></div></div>
  <details class="ed-mais"><summary>Mais detalhes (subtítulo, autor, descrição)</summary>
    <label>Subtítulo</label><input name="subtitle" value="${v('subtitle')}" maxlength="80"><label>Autor</label><input name="author" value="${b ? v('author') : 'Editora Digital'}"><label class="lb-mega">Descrição <button type="button" class="mega-bt" data-falar-campo="desc" aria-label="Ouvir a descrição">${Voz.MEGA}</button></label><textarea name="desc" rows="4" maxlength="4000">${v('desc')}</textarea></details>
  <label class="ed-pub"><input type="checkbox" name="pub" ${!b || b.status === 'published' ? 'checked' : ''}> Mostrar na loja <span class="small muted">(conteúdo revisado e com direitos)</span></label>
  <div class="alert err" id="ferr" hidden></div><button class="btn buy ed-salvar">Salvar</button></form></section>`;
}
async function painelPedidos() {
  if (C) setTimeout(() => ouvir(C.db.collection('pedidos'), () => { toast('Novo pedido chegou!'); render(); }), 0);
  const os = (await S.allOrders()).sort((a, b) => b.created - a.created);
  const linhas = await Promise.all(os.map(async o => { const t = (await Promise.all(o.items.map(book))).map(b => esc(b?.title)).join(', ');
    const c = o.contato || {}; const msg = `Olá! Aqui é da Editora Digital. O pagamento do seu pedido ${o.id.slice(-6).toUpperCase()} foi confirmado\n\nSeu e-book já está liberado: ${t.replace(/&amp;/g, '&')}.\nPara ler ou baixar, abra a loja, entre com seu CPF e toque em Minha conta:\n${LOJA}\n\nBoa leitura!`;
    const envio = c.canal === 'whatsapp' ? `<a class="btn sm zap" href="https://wa.me/${c.whatsapp}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Enviar no WhatsApp</a>` : c.canal === 'email' ? `<a class="btn sm" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Seu e-book foi liberado')}&body=${encodeURIComponent(msg)}">Enviar por e-mail</a>` : '<span class="small muted">Cliente vê em Minha conta</span>';
    return `<tr><td>${o.id.slice(-6).toUpperCase()}<div class="small muted">${new Date(o.created).toLocaleString('pt-BR')} · CPF ${esc(o.buyerMask)}</div><div class="small">${esc(canalTxt(c))}</div></td><td>${t}</td><td>${brl(o.totalCents)}</td><td>${o.status === 'pago' ? `<div>Pago ✓ <span class="small muted">comp. ${esc(o.receipt)}</span></div>${envio}` : `<form class="acoes" data-conf="${o.id}"><input name="rc" placeholder="Nº do comprovante" required style="max-width:150px"><input name="vl" placeholder="Valor pago" required style="max-width:100px"><button class="btn sm">Confirmar</button></form>`}</td></tr>`; }));
  return `<section><p><a href="#/admin">← Painel</a></p><h1>Pedidos</h1><p class="small muted">Confira o pagamento no app do Mercado Pago. Só confirme com o comprovante e o valor exato — aí o livro é liberado para o cliente.</p><table class="tbl"><tr><th>Pedido</th><th>Livros</th><th>Total</th><th>Pagamento</th></tr>${linhas.join('') || '<tr><td colspan="4">Nenhum pedido ainda.</td></tr>'}</table></section>`;
}

// ---------- ações ----------
async function addCart(id, ir) { const b = await book(id); if (!b || b.demo) return toast('Livro de demonstração não está à venda.');
  { const s = sessao(); if (s && s.role !== 'dono' && await temAcesso(s, id).catch(() => false)) { toast('Você já tem este livro! Abrindo na sua biblioteca.'); location.hash = '#/ler/' + id; return; } } const c = cart(); if (!c.includes(id)) c.push(id); setCart(c); if (ir) location.hash = '#/finalizar'; else toast('Adicionado ao carrinho'); }
document.addEventListener('click', async e => {
  const bv = e.target.closest('[data-ver]'); if (bv) { const m = bv.dataset.ver; ls.set('verCatalogo', m); document.querySelectorAll('[data-ver]').forEach(x => x.classList.toggle('on', x.dataset.ver === m)); render(); return; }
  const est = e.target.closest('[data-nota]'); if (est) { const n = +est.dataset.nota, id = est.dataset.id; const s = sessao(); if (!s || s.role === 'dono' || !(await temAcesso(s, id))) return toast('Só quem comprou o livro pode avaliar.');
    est.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.nota <= n));
    try { await avaliar(id, n); toast('Obrigado! Sua avaliação foi registrada.'); posicao[location.hash || '#/'] = scrollY; voltando = true; await render(); } catch (x) { toast('Não foi possível salvar a avaliação: ' + x.message); } return; }
  if (e.target.closest('#lermais')) { const d = $('#pdesc'); const aberto = d.classList.toggle('aberto'); e.target.textContent = aberto ? 'Mostrar menos ▴' : 'Ler mais ▾'; return; }
  if (e.target.closest('#gerar')) { const f = $('#flivro'); f._capa = null; f.cm.value = 'gen'; return previewGerada(f); }
  const t = e.target.closest('[data-add],[data-buy],[data-rm],[data-pub],[data-del],[data-dl],[data-bonus],#fechar'); if (!t) return;
  if (t.dataset.add) return addCart(t.dataset.add);
  if (t.dataset.buy) return addCart(t.dataset.buy, true);
  if (t.dataset.rm) { setCart(cart().filter(x => x !== t.dataset.rm)); return render(); }
  if (t.dataset.pub) { const b = await book(t.dataset.pub); if (b.status !== 'published' && (!temPdf(b) || !coverSrc(b))) return toast('Precisa de PDF e capa para publicar.'); b.status = b.status === 'published' ? 'draft' : 'published'; try { await S.saveBook(b); } catch (x) { toast(x.message); } return render(); }
  if (t.dataset.del) { if (!confirm('Excluir este livro da loja? Os clientes que já compraram perdem o acesso.')) return; const id = t.dataset.del; try { await S.delBook(id); } catch (x) { return toast(x.message); } if (id.startsWith('demo')) ls.set('ocultos', [...ls.get('ocultos', []), id]); toast('Livro excluído da loja.'); if (location.hash.startsWith('#/livro/')) { location.hash = '#/admin'; return; } return render(); }
  if (t.dataset.bonus) { const s = sessao(); if (!s || !(await temAcesso(s, t.dataset.bonus))) return toast('Entre na conta que comprou o livro.'); return baixarBonus(t.dataset.bonus, t.dataset.arq, t.dataset.nome); }
  if (t.dataset.dl) { const s = sessao(), b = await book(t.dataset.dl); if (!s || !(await temAcesso(s, b.id))) return; return baixar(b); }
  if (t.id === 'fechar') { location.hash = '#/finalizar'; }
});
document.addEventListener('change', async e => {
  if (e.target.closest('#filtros') && e.target.tagName === 'SELECT') return e.target.form.requestSubmit();
  const f = e.target.closest('#flivro'); if (!f) return;
  const t = e.target;
  if (t.name === 'pdf' && t.files[0]) { $('#tpdf').textContent = '✓ ' + t.files[0].name + ' (' + (t.files[0].size / 1048576).toFixed(1) + ' MB)'; $('#tpdf').classList.add('okt'); }
  if (t.name === 'capa' && t.files[0]) { try { const bl = await lerImagem(t.files[0]); f._capa = bl; f.cm.value = 'up'; $('#prev').src = URL.createObjectURL(bl); } catch (x) { const e2 = $('#ferr'); e2.hidden = false; e2.textContent = x.message; toast(x.message); } }
  if (t.name === 'price') { const fx = FAIXAS.find(x => x[0] === toCents(t.value)); f.mp.value = fx ? fx[1] : ''; }
  if (["titulo","author","cat"].includes(t.name)) previewGerada(f);
});
document.addEventListener('input', e => { const f = e.target.closest('#flivro'); if (f && ["titulo","author"].includes(e.target.name)) { clearTimeout(f._tm); f._tm = setTimeout(() => previewGerada(f), 300); } });
async function previewGerada(f) { if (f.cm.value !== 'gen') return; const bl = await gerarCapa(f.titulo.value, f.author.value, f.cat.value); f._gen = bl; $('#prev').src = URL.createObjectURL(bl); }
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'fent') { e.preventDefault(); try { await setContato(lerEntrega(f)); toast('Preferência salva.'); } catch (x) { toast(x.message); } return; }
  if (f.id === 'filtros') { e.preventDefault(); const n = new URLSearchParams(); for (const [k, v] of new FormData(f)) if (v) n.set(k, v); location.hash = '#/catalogo?' + n; return; }
  if (f.id === 'fesq') { e.preventDefault(); const em = f.querySelector('#resq').value.trim().toLowerCase(), er = $('#eesq'), bt = f.querySelector('button'); bt.disabled = true;
    try { await window.__sbRecuperar(em); f.innerHTML = '<h1>Pronto!</h1><p>Se esse e-mail tiver conta, você vai receber um link em alguns minutos. Abra o link <b>neste celular ou computador</b> para criar a senha nova.</p><p class="small muted">Não chegou? Confira o spam.</p>'; }
    catch (x) { bt.disabled = false; er.hidden = false; er.textContent = x.message; } return; }
  if (f.id === 'fnova') { e.preventDefault(); const a = f.querySelector('#ns1').value, b2 = f.querySelector('#ns2').value, er = $('#enova');
    if (a.length < 6) { er.hidden = false; er.textContent = 'Use pelo menos 6 caracteres.'; return; } if (a !== b2) { er.hidden = false; er.textContent = 'As senhas não são iguais.'; return; }
    try { await window.__sbNovaSenha(a); toast('Senha alterada! Entre com a senha nova.'); location.hash = '#/entrar'; } catch (x) { er.hidden = false; er.textContent = x.message; } return; }
  if (f.id === 'login') {
    e.preventDefault(); const err = $('#lerr'); err.hidden = true; const ident = (f.lemail.value || '').trim(), senha = f.senha.value;
    const modoCpf = !!f.querySelector('.modo-login [data-modo=cpf].on'); const ehCpf = C ? modoCpf : (!ident.includes('@') && onlyDigits(ident).length === 11); const cpf = onlyDigits(ident);
    if (C && modoCpf && cpf.length !== 11) { err.hidden = false; err.textContent = 'Digite o CPF com 11 números.'; return; }
    if (C && !modoCpf && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ident)) { err.hidden = false; err.textContent = 'Digite um e-mail válido. Para entrar com CPF, toque na aba "Entrar com CPF".'; return; }
    if (!C && !cpfValido(cpf)) { err.hidden = false; err.textContent = 'CPF inválido. Confira os números.'; return; }
    if (senha.length < 6) { err.hidden = false; err.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
    let contato = null; if (!ehCpf && f.querySelector('input[name=canal]')) { try { contato = lerEntrega(f); } catch (x) { err.hidden = false; err.textContent = x.message; return; } }
    const ch = await hash('cpf:' + cpf), sh = await hash('senha:' + cpf + ':' + senha); const dono = ls.get('dono', null), clientes = ls.get('clientes', {});
    let role;
    if (C) { // conta na nuvem (Supabase): cliente entra com e-mail; o dono também pode entrar com CPF
      const btn = f.querySelector('button'); btn.disabled = true; const em = ident.toLowerCase();
      try {
        if (ehCpf) { await window.__sbEntrarCpf(cpf, senha); }
        else { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('Digite um e-mail válido.'); await window.__sbEntrar(em, senha); }
      } catch (x) { btn.disabled = false; err.hidden = false; err.textContent = x.message;
        if (/Senha incorreta/i.test(x.message) && !ehCpf) { try { sessionStorage.setItem('esq-email', em); } catch { } err.insertAdjacentHTML('beforeend', '<a class="btn sm rec-bt" href="#/esqueci">Recuperar a senha por e-mail</a>'); }
        return; }
      try { const ref = C.db.doc(`data/users/${C.uid}/conta`); const d = await withTimeout(ref.get()); const velho = d.exists ? d.data() : {};
        const idHash = velho.cpf || await hash('email:' + (C.email || em)); const idMask = ehCpf ? mascara(cpf) : mascaraEmail(C.email || em);
        await withTimeout(ref.set({ ...velho, idHash, idMask, logado: true, contato: contato || velho.contato || (!ehCpf && !f.querySelector('input[name=canal]') && !C.owner ? { canal: 'email', email: (C.email || em) } : null) })); if (!d.exists) toast(C.owner ? 'Conta de DONO criada.' : 'Conta criada.');
        ls.set('sessao', { role: C.owner ? 'dono' : 'cliente', cpfHash: idHash, cpfMask: idMask });
      } catch (x) { btn.disabled = false; err.hidden = false; err.textContent = 'Não consegui salvar: ' + x.message; return; }
      const volta = ls.get('voltar', null); ls.set('voltar', null);
      location.hash = C.owner ? '#/admin' : (volta || '#/conta'); return;
      role = C.owner ? 'dono' : 'cliente';
    } else
    if (dono && dono.cpf === ch) { if (dono.senha !== sh) { err.hidden = false; err.textContent = 'Senha incorreta.'; return; } role = 'dono'; }
    else if (clientes[ch]) { if (clientes[ch] !== sh) { err.hidden = false; err.textContent = 'Senha incorreta.'; return; } role = 'cliente'; }
    else if (!dono) { ls.set('dono', { cpf: ch, senha: sh }); role = 'dono'; toast('Conta de DONO criada.'); }
    else { clientes[ch] = sh; ls.set('clientes', clientes); role = 'cliente'; toast('Conta criada.'); }
    ls.set('sessao', { role, cpfHash: ch, cpfMask: mascara(cpf) }); if (!C && contato) ls.set('contato:' + ch, contato);
    const volta = ls.get('voltar', null); ls.set('voltar', null);
    location.hash = role === 'dono' ? '#/admin' : (volta || '#/conta'); return;
  }
  if (f.id === 'flivro') {
    e.preventDefault(); if (!isDono()) return; const err = $('#ferr'); err.hidden = true; const btn = f.querySelector('button.btn.buy');
    const fail = m => { err.hidden = false; err.textContent = m; btn.disabled = false; };
    btn.disabled = true;
    try {
      const old = f.dataset.id ? await book(f.dataset.id) : null;
      const priceCents = toCents(f.price.value); if (!priceCents) return fail('Preço inválido. Ex.: 29,90');
      if (!linkMpOk(f.mp.value)) return fail('O link precisa ser do Mercado Pago (mercadopago.com.br ou mpago.la).');
      const b = old ? { ...old, demo: false, created: old.created || Date.now(), coverV: old.coverV || 0 } : { id: uid(), created: Date.now(), demo: false, coverV: 0 };
      Object.assign(b, { title: f.titulo.value.trim(), subtitle: f.subtitle.value.trim(), author: f.author.value.trim() || 'Editora Digital', cat: f.cat.value, priceCents, desc: f.desc.value.trim(), mpLink: f.mp.value.trim() });
      let novoPdf = null, novaCapa = null;
      if (f.pdf.files[0]) { const p = await lerPdf(f.pdf.files[0]); novoPdf = p.blob; b.pages = p.pages; b.pdfName = p.name; }
      if (!novoPdf && !temPdf(b)) return fail('Anexe o arquivo PDF.');
      const cm = f.cm.value;
      if (cm === 'keep' && !b.cover && !b.coverAsset && b.staticCover) novaCapa = await (await fetch(b.staticCover)).blob();
      if (cm === 'gen') novaCapa = f._gen || await gerarCapa(b.title, b.author, b.cat);
      if (cm === 'up' && !f._capa) return fail('Escolha a imagem da capa.');
      if (f._capa) novaCapa = f._capa; // se você escolheu uma imagem, ela é a capa
      if (cm !== 'keep') b.coverV = (b.coverV || 0) + 1;
      b.status = f.pub.checked ? 'published' : 'draft';
      btn.textContent = 'Enviando… (PDF grande pode levar 1 minuto)'; await S.saveBook(b, novoPdf, novaCapa); toast(b.status === 'published' ? 'Livro salvo! Veja como ficou na loja.' : 'Salvo como RASCUNHO (marque “colocar na loja” para aparecer no início).'); location.hash = b.status === 'published' ? '#/' : '#/admin';
    } catch (x) { fail(x.message || 'Erro ao salvar. Se o PDF for muito grande, o navegador pode ter recusado.'); }
    return;
  }
  if (f.dataset.conf) {
    e.preventDefault(); if (!isDono()) return; const todos = await S.allOrders(); const o = todos.find(x => x.id === f.dataset.conf); if (!o) return;
    const rc = f.rc.value.trim(), vl = toCents(f.vl.value);
    if (rc.length < 4) return toast('Informe o número do comprovante.');
    if (vl !== o.totalCents) return toast(`Valor diferente do pedido (${brl(o.totalCents)}). Não liberado.`);
    if (todos.some(x => x.receipt === rc)) return toast('Esse comprovante já foi usado em outro pedido.');
    try { await S.confirm(o, rc); } catch (x) { return toast(x.message); }
    const c = o.contato || {}; if (c.canal === 'whatsapp' || c.canal === 'email') toast('Liberado! Agora toque em "' + (c.canal === 'whatsapp' ? 'Enviar no WhatsApp' : 'Enviar por e-mail') + '" para avisar o cliente.'); else toast('Pagamento confirmado. Livro liberado ao cliente.'); render();
  }
});

// ---------- roteador ----------
// ----- navegação: botão Voltar + lembrar a posição da tela -----
const pilha = []; const posicao = {}; let voltando = false;
addEventListener('scroll', () => { posicao[location.hash || '#/'] = scrollY; }, { passive: true });
function voltar() { if (pilha.length > 1) { voltando = true; history.back(); } else { voltando = true; location.hash = '#/'; } }
document.addEventListener('click', e => { if (e.target.closest('.voltar')) { e.preventDefault(); voltar(); } });
// ----- carrosséis: passam sozinhos, param ao tocar e obedecem ao dedo -----
let carrosseis = [];
function pararCarrosseis() { carrosseis.forEach(c => c()); carrosseis = []; }
function iniciarCarrosseis() {
  document.querySelectorAll('.marquee').forEach(m => {
    const t = m.querySelector('.trilho'); if (!t || !t.children.length) return;
    const n = Math.floor(t.children.length / 2) || t.children.length; const orig = [...t.children].slice(0, n);
    let w = 0;
    const medir = () => { w = t.children[n] ? t.children[n].offsetLeft - t.children[0].offsetLeft : 0;
      let guard = 0; while (w > 0 && t.scrollWidth < w * 2 + m.clientWidth + 40 && guard++ < 6) orig.forEach(el => t.appendChild(el.cloneNode(true))); };
    const emendar = () => { if (w <= 0) return; if (m.scrollLeft >= w) m.scrollLeft -= w; else if (m.scrollLeft < 1) m.scrollLeft += w; };
    let parado = 0, ultimo = performance.now(), vivo = true, acum = 0;
    const segurar = () => { parado = Date.now() + 1e9; };
    const soltar = () => { parado = Date.now() + 2500; };
    m.addEventListener('pointerdown', segurar); m.addEventListener('touchstart', segurar, { passive: true });
    m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar); m.addEventListener('touchend', soltar);
    m.addEventListener('mouseleave', soltar); m.addEventListener('wheel', () => { parado = Date.now() + 2500; }, { passive: true });
    m.addEventListener('scroll', emendar, { passive: true });
    const passo = tm => { if (!vivo) return; const dt = Math.min(64, tm - ultimo); ultimo = tm;
      if (!w) { medir(); if (w) m.scrollLeft = w; }
      if (w && Date.now() > parado && !matchMedia('(prefers-reduced-motion: reduce)').matches) { acum += dt * 0.035; if (acum >= 1) { const k = Math.floor(acum); acum -= k; m.scrollLeft += k; } }
      emendar(); requestAnimationFrame(passo); };
    requestAnimationFrame(passo); carrosseis.push(() => { vivo = false; });
  });
}
function marcarAba(h) {
  const st = document.getElementById('strip'); if (!st) return;
  const cat = (h.match(/[?&]cat=([^&]+)/) || [])[1];
  const alvo = h === '#/' || h === '#' ? '#/' : h.startsWith('#/catalogo') ? (cat ? '#/catalogo?cat=' + cat : '#/catalogo') : h.startsWith('#/academia') ? '#/academia' : /^#\/projeto(\/|\?|$)/.test(h) ? '#/projeto' : null;
  st.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === alvo));
  const on = st.querySelector('a.on'); if (on && on.scrollIntoView) try { on.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {}
}
let renderVez = 0;
async function render() {
  const vez = ++renderVez;
  pararCarrosseis(); if (window.Voz) Voz.parar();
  pararOuvinte();
  const h = location.hash || '#/';
  marcarAba(h);
  if (pilha.length > 1 && pilha[pilha.length - 2] === h) { pilha.pop(); voltando = true; } else if (pilha[pilha.length - 1] !== h) pilha.push(h);
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'); const parts = path.split('/'); const fn = R[parts[0]] || R[''];
  moldura();
  try { NOTAS = (await notas()).ag; } catch { }
  try { const html = await fn(new URLSearchParams(qs || ''), parts[1], parts[2]); if (vez !== renderVez) return; if (html) $('#app').innerHTML = html; } catch (x) { if (vez !== renderVez) return; $('#app').innerHTML = `<div class="alert err">Erro: ${esc(x.message)}. Se estiver em aba anônima, o navegador pode bloquear o armazenamento.</div>`; }
  if (semIDB && !$('#avisomem')) $('#app').insertAdjacentHTML('afterbegin', '<div class="alert err" id="avisomem">Seu navegador bloqueou o armazenamento: o que você cadastrar funciona agora, mas some ao fechar a página.</div>');
  const f = $('#flivro'); if (f && f.cm.value === 'gen') previewGerada(f);
  const fa = $('#fautor'); if (fa && window.__autPrev) window.__autPrev(fa);
  if (parts[0] && parts[0] !== 'sair') $('#app').insertAdjacentHTML('afterbegin', '<button class="voltar' + (/^projeto/.test(parts[0]) ? ' estatico' : '') + '" aria-label="Voltar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Voltar</button>');
  iniciarCarrosseis(); const lt = $('#leitor'); if (lt) abrirLeitor(lt);
  const y = voltando ? (posicao[h] || 0) : 0; voltando = false;
  requestAnimationFrame(() => scrollTo(0, y)); if (y) setTimeout(() => scrollTo(0, y), 250);
}
$('#app').innerHTML = '<p class="empty muted">Carregando a loja…</p>';
const medeHdr = () => document.documentElement.style.setProperty('--hdrH', ($('header.top')?.offsetHeight || 150) + 'px'); medeHdr(); addEventListener('resize', medeHdr);
cloudReady.then(async () => {
  if (C) {
    $('.simbar').textContent = 'Compra segura pelo Mercado Pago. Seu e-book fica liberado na sua conta assim que o pagamento é confirmado.';
    try { const ref = C.db.doc(`data/users/${C.uid}/conta`); const d = await withTimeout(ref.get(), 12000).catch(() => withTimeout(ref.get(), 12000));
      ls.set('sessao', d.exists && d.data().logado ? { role: C.owner ? 'dono' : 'cliente', cpfHash: d.data().idHash || d.data().cpf, cpfMask: d.data().idMask || d.data().cpfMask } : null); } catch { }
  }
  addEventListener('hashchange', render); render();
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (a && !e.defaultPrevented && a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); render(); } });
});

// Proteção do conteúdo: dificulta copiar capas e páginas do leitor (o PDF já sai com o e-mail do comprador)
(() => {
  const protegido = e => e.target.closest && e.target.closest('img, canvas, .cover, .leitor2');
  document.addEventListener('contextmenu', e => { if (protegido(e)) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (protegido(e)) e.preventDefault(); });
  document.addEventListener('copy', e => { if (e.target.closest && e.target.closest('.leitor2')) e.preventDefault(); });
  try { console.log('%cEditora Digital', 'font:700 20px sans-serif;color:#8a5bff', '\nConteúdo protegido por direitos autorais. Cada PDF vendido leva a identificação do comprador.'); } catch {}
})();

// megafone: ouvir descrições (página do livro e painel do dono)
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-falar],[data-falar-livro],[data-falar-campo]'); if (!t || !window.Voz) return; e.preventDefault();
  if (t.dataset.falar) { const d = document.getElementById(t.dataset.falar); return Voz.falar((t.dataset.titulo ? t.dataset.titulo + '. ' : '') + (d ? d.textContent : ''), t, t.dataset.livro); }
  if (t.dataset.falarLivro) { const b = await book(t.dataset.falarLivro); return Voz.falar(b ? b.title + '. ' + (b.desc || 'Sem descrição.') : '', t, t.dataset.falarLivro); }
  if (t.dataset.falarCampo) { const f = t.closest('form'); const c = f && f.elements[t.dataset.falarCampo]; return Voz.falar(c ? c.value : '', t); }
});

// troca entre entrar com e-mail e entrar com CPF (CPF é para a conta do dono)
document.addEventListener('click', e => {
  const b = e.target.closest('.modo-login button'); if (!b) return; e.preventDefault();
  const f = b.closest('form'); const cpf = b.dataset.modo === 'cpf';
  f.querySelectorAll('.modo-login button').forEach(x => x.classList.toggle('on', x === b));
  const i = f.lemail; i.value = ''; i.placeholder = cpf ? '000.000.000-00' : 'seuemail@exemplo.com'; i.inputMode = cpf ? 'numeric' : 'email';
  document.getElementById('lblid').textContent = cpf ? 'CPF' : 'E-mail';
  const ent = document.getElementById('blocoEnt'); if (ent) ent.hidden = cpf;
  const d = document.getElementById('dicaLogin'); if (d) d.textContent = cpf ? 'Entrar com CPF é para a conta do dono da loja.' : 'Se o e-mail ainda não tem conta, ela é criada com essa senha.';
  i.focus();
});
