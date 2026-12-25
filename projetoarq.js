// "Projeto arquitetônico" (público): questionário simples, modelo de rascunho a lápis, foto do rascunho,
// notas da norma de Rio Verde, prévia (3D + folhas com marca d'água) e download só depois do pagamento de R$ 500.
// O projeto completo é desenhado pelo engenheiro (com o Claude) a partir do rascunho; a prévia aparece aqui quando fica pronta.
// Rotas: #/projeto (início e formulário), #/projeto/meus, #/projeto/p/<id>, #/projeto/admin (só o dono).
// Ajustes públicos (botão aberto ao público, WhatsApp do engenheiro) ficam em projetos_config, chave 'publico'.
(function () {
  'use strict';
  const sb = () => window.__sb;
  const dono = () => typeof isDono === 'function' && isDono();
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const aviso = t => { if (typeof toast === 'function') toast(t); else alert(t); };
  const dig = v => String(v || '').replace(/\D/g, '');
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : NaN; };
  const br = (v, n = 2) => isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }) : '-';
  const normZap = v => { let d = dig(v); if (d.length === 10 || d.length === 11) d = '55' + d; return /^55\d{10,11}$/.test(d) ? d : ''; };
  const fmtZap = d => d ? `(${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}` : '';
  const numPed = id => String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  const zapUrl = (n, t) => `https://wa.me/${n}?text=${encodeURIComponent(t)}`;
  function cpfOk(c) { c = dig(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false; const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; }
  const cpfMask = c => { c = dig(c); return c.length === 11 ? `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**` : ''; };
  async function eu() { try { return (await sb().auth.getSession()).data.session?.user || null; } catch { return null; } }
  const VALOR = 130000; // 25/12/2026: R$ 1.300, só o projeto, sem ART (antes R$ 300)
  const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // ---------- ajustes públicos ----------
  let CFG = null;
  try { CFG = JSON.parse(localStorage.getItem('projPublico') || 'null'); } catch { }
  window.__projAberto = !!CFG?.aberto;
  async function cfg(forcar) {
    if (CFG && !forcar && CFG._t > Date.now() - 60000) return CFG;
    try {
      const { data } = await sb().from('projetos_config').select('valor').eq('chave', 'publico').maybeSingle();
      CFG = { aberto: false, whatsapp: '', ...(data?.valor || {}), _t: Date.now() };
      try { localStorage.setItem('projPublico', JSON.stringify(CFG)); } catch { }
    } catch { CFG = CFG || { aberto: false, whatsapp: '' }; }
    const antes = window.__projAberto; window.__projAberto = !!CFG.aberto;
    if (antes !== window.__projAberto && typeof moldura === 'function') { try { moldura(); } catch { } }
    return CFG;
  }
  setTimeout(() => { if (window.__sb) cfg(true); }, 0);

  // ---------- norma de Rio Verde (Lei 5.478/2008, Tabela I; Código de Obras; LC 294/2023) ----------
  function lerLote(t) {
    const m = String(t || '').replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*(?:m\s*)?[x×X*por ]+\s*(\d+(?:\.\d+)?)/);
    if (!m) return null; const fr = +m[1], fu = +m[2];
    if (!(fr >= 3 && fu >= 5 && fr <= 200 && fu <= 400)) return null;
    return { fr, fu, area: fr * fu };
  }
  function regras(L) {
    const n = [];
    n.push(['Recuo da frente: 3,00 m', 'A casa fica pelo menos 3 m para dentro do lote, contando da frente. Nesse espaço pode ter muro, garagem (até 3,50 m de largura), rampa e jardim.']);
    n.push(['Lados e fundo com janela: 1,50 m', 'Parede com janela ou porta virada para o vizinho fica a 1,50 m da divisa. Parede sem janela pode encostar na divisa (casa de até 2 andares).']);
    n.push([`Área máxima construída no chão: ${br(L.area * 0.7, 0)} m²`, 'É 70% do lote (taxa de ocupação). Beiral de até 1,20 m não entra na conta.']);
    n.push([`Área de grama ou terra: ${br(L.area * 0.2, 0)} m²`, 'É 20% do lote, sem piso, para a chuva entrar no solo (área permeável).']);
    n.push(['Caixa de recarga', 'A prefeitura pede uma caixa que guarda a água da chuva: 1 m³ a cada 200 m² de área coberta. Já vai desenhada no projeto.']);
    n.push(['Calçada de 2,50 m', 'Com árvore, lixeira e 1,20 m livre junto ao muro para cadeirante passar.']);
    const av = [];
    if (L.fr < 10 || L.area < 360) av.push('Seu lote é menor que o padrão da lei (360 m² e 10 m de frente). Isso é comum em loteamentos e desmembramentos. O engenheiro confere na certidão de uso do solo do seu lote.');
    if (L.fr < 7) av.push(`Lote estreito: com ${br(L.fr, 2)} m de frente, a casa encosta de um lado (parede sem janela) e deixa 1,50 m do lado das janelas. Sobram ${br(L.fr - 1.5, 2)} m de largura para a casa.`);
    return { n, av };
  }
  function desenhoLote(L) {
    const W = 220, H = 300, m = 18, s = Math.min((W - 2 * m) / L.fr, (H - 2 * m - 26) / (L.fu + 2.5));
    const lw = L.fr * s, lh = L.fu * s, x0 = (W - lw) / 2, y0 = m, cal = 2.5 * s;
    const lat = Math.min(1.5, L.fr / 2 - 0.5) * s, rf = 3 * s, rb = 1.5 * s;
    const ex = L.fr < 7 ? x0 : x0 + lat, ew = L.fr < 7 ? lw - lat : lw - 2 * lat;
    return `<svg viewBox="0 0 ${W} ${H}" class="pa-lote" role="img" aria-label="Seu lote com a área onde pode construir">
<rect x="${x0}" y="${y0}" width="${lw}" height="${lh}" fill="none" stroke="currentColor" stroke-width="2"/>
<rect x="${ex}" y="${y0 + rb}" width="${Math.max(0, ew)}" height="${Math.max(0, lh - rf - rb)}" fill="#16a34a" fill-opacity=".18" stroke="#16a34a" stroke-dasharray="4 3"/>
<rect x="${x0}" y="${y0 + lh - rf}" width="${lw}" height="${rf}" fill="#dc2626" fill-opacity=".12"/>
<rect x="${x0}" y="${y0 + lh}" width="${lw}" height="${cal}" fill="#94a3b8" fill-opacity=".35"/>
<text x="${W / 2}" y="${y0 + lh - rf / 2 + 4}" text-anchor="middle" font-size="10" fill="#dc2626">recuo 3 m</text>
<text x="${W / 2}" y="${y0 + (lh - rf + rb) / 2}" text-anchor="middle" font-size="11" fill="#16a34a">pode construir</text>
<text x="${W / 2}" y="${y0 + lh + cal / 2 + 4}" text-anchor="middle" font-size="9" fill="currentColor">calçada 2,50 m</text>
<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">RUA</text>
<text x="${W / 2}" y="${y0 - 5}" text-anchor="middle" font-size="10" fill="currentColor">${br(L.fr, 2)} m</text>
<text x="${x0 + lw + 6}" y="${y0 + lh / 2}" font-size="10" fill="currentColor" transform="rotate(90 ${x0 + lw + 6} ${y0 + lh / 2})" text-anchor="middle">${br(L.fu, 2)} m</text></svg>`;
  }
  function blocoNorma(L) {
    if (!L) return '<p class="muted pa-dica">Digite o tamanho do lote (ex.: 12 x 30) para ver o que a lei de Rio Verde pede para ele.</p>';
    const { n, av } = regras(L);
    return `<div class="pa-norma"><div class="pa-nt"><b>Seu lote: ${br(L.fr, 2)} x ${br(L.fu, 2)} m = ${br(L.area, 2)} m²</b><span>O que a lei de Rio Verde pede</span></div>
<div class="pa-ng">${desenhoLote(L)}<ol>${n.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol></div>
${av.map(a => `<p class="pa-av">${esc(a)}</p>`).join('')}</div>`;
  }

  // ---------- ícones e estilo ----------
  const IZ = '<svg viewBox="0 0 24 24" class="pa-iz" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
  const ICAD = '<svg viewBox="0 0 24 24" class="pa-iz" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const IBX = '<svg viewBox="0 0 24 24" class="pa-iz" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
  const CSS = `<style>.pa h1{margin:0 0 6px}.pa .card{margin:12px 0}.pa-sub{color:var(--muted);margin:0 0 10px}
.pa-passos{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin:12px 0}.pa-passos div{background:var(--surface2);border-radius:12px;padding:10px;font-size:.88rem}.pa-passos b{display:block;font-size:.95rem;margin-bottom:2px}
.pa-preco{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.pa-preco b{font-size:1.6rem}.pa-dica{font-size:.86rem;color:var(--muted)}
.pa form label{display:flex;flex-direction:column;gap:4px;font-size:.9rem;margin:8px 0}.pa form input,.pa form textarea{font:inherit;font-weight:600;padding:10px;border-radius:10px;border:1px solid var(--line);background:#fff;color:#111}.pa form input::placeholder,.pa form textarea::placeholder{color:#8a8f98;font-weight:400}.pa .g2,.pa .g4{align-items:end}
.pa .g2{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}.pa .g4{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:0 8px}@media(max-width:560px){.pa .g4{grid-template-columns:1fr 1fr}.pa .g2{grid-template-columns:1fr}}
.pa h2{font-size:1.08rem;margin:0 0 6px}.pa-mod{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}.pa-mod a{display:block;border:1px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;color:var(--ink);background:#fbfaf4}.pa-mod img{width:100%;display:block}.pa-mod span{display:block;padding:6px 10px;font-size:.85rem;background:var(--surface)}
.pa-norma{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--surface)}.pa-nt{display:flex;flex-direction:column;margin-bottom:8px}.pa-nt span{color:var(--muted);font-size:.85rem}
.pa-ng{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:start}@media(max-width:520px){.pa-ng{grid-template-columns:1fr}.pa-lote{max-width:170px;margin:auto}}.pa-lote{width:100%;color:var(--ink)}
.pa-ng ol{margin:0;padding-left:18px;display:grid;gap:6px}.pa-ng li b{display:block;font-size:.92rem}.pa-ng li span{font-size:.84rem;color:var(--muted)}
.pa-av{background:#fff4e5;color:#6b4100;border-radius:10px;padding:8px 10px;font-size:.86rem;margin:8px 0 0}
.pa-fotos{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.pa-fotos img{width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
.pa-drop{border:2px dashed var(--line);border-radius:12px;padding:14px;text-align:center;cursor:pointer;display:block}.pa-drop input{display:none}
.pa .btn{width:100%}.pa .btn.zap{background:#1f8f4e;color:#fff}.pa .btn.lock{background:var(--surface2);color:var(--muted);border:1px solid var(--line);pointer-events:none}
.pa-iz{width:20px;height:20px;flex:none}.pa-bts{display:grid;gap:8px;grid-template-columns:1fr 1fr}.pa-bts .btn{min-height:48px}@media(max-width:420px){.pa-bts{grid-template-columns:1fr}}
.pa-down{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:stretch}.pa-down .zapic{width:54px;padding:0;border-radius:12px}
.pa-st{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:10px 0}.pa-st div{font-size:.74rem;text-align:center;color:var(--muted);border-top:4px solid var(--line);padding-top:4px}.pa-st div.on{color:var(--ink);border-color:var(--ok);font-weight:700}
.pa-dados{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.pa-dados div{background:var(--surface2);border-radius:10px;padding:8px;font-size:.82rem}.pa-dados b{display:block;font-size:.95rem;word-break:break-word}
.pa-cor{display:grid;gap:8px}.pa-cor article{border-left:4px solid #f59e0b;background:var(--surface2);border-radius:10px;padding:10px 12px}.pa-cor h3{margin:0 0 4px;font-size:.98rem}.pa-cor p{margin:2px 0;font-size:.88rem}.pa-cor .nm{color:var(--muted);font-size:.76rem}
.pa-prev{display:grid;gap:10px}.pa-prev figure{margin:0;position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.pa-prev img{width:100%;display:block;pointer-events:none}
.pa-prev figure::after{content:"PRÉVIA";position:absolute;inset:0;display:grid;place-items:center;font:800 clamp(2rem,12vw,5rem) system-ui;color:rgba(220,38,38,.16);transform:rotate(-24deg);pointer-events:none}.pa-prev figcaption{position:absolute;left:8px;bottom:8px;background:rgba(17,24,39,.75);color:#fff;font-size:.78rem;padding:3px 8px;border-radius:99px}
.pa-pix{text-align:center}.pa-pix img{width:220px;max-width:80%;margin:auto;display:block}.pa-pix textarea{width:100%;font-size:.72rem;margin:8px 0}
.pa-lista a.card{display:flex;justify-content:space-between;gap:10px;align-items:center;text-decoration:none;color:var(--ink)}.pa-sel{font-size:.74rem;padding:3px 8px;border-radius:99px;background:var(--surface2);white-space:nowrap}.pa-sel.ok{background:#dcfce7;color:#166534}.pa-sel.av{background:#fff4e5;color:#6b4100}
.pa-adm table{width:100%;border-collapse:collapse;font-size:.84rem}.pa-adm td{padding:8px 4px;border-bottom:1px solid var(--line);vertical-align:top}.pa-adm .lin{flex-direction:row!important;align-items:center;gap:8px}.pa-adm .lin input{width:22px;height:22px}</style>`;

  const zapBtn = (c, txt, rot = 'Tirar dúvidas com o engenheiro (grátis)') => c?.whatsapp ? `<a class="btn zap" target="_blank" rel="noopener" href="${esc(zapUrl(c.whatsapp, txt))}">${IZ}${esc(rot)}</a>` : '';
  const ST = { enviado: ['Recebido', 'av'], gerando: ['Engenheiro desenhando', 'av'], ajuste: ['Falta uma informação', 'av'], pronto: ['Prévia pronta', 'ok'], rascunho: ['Rascunho', ''] };
  const selo = p => p.pago_em ? '<span class="pa-sel ok">Pago, liberado</span>' : `<span class="pa-sel ${ST[p.status]?.[1] || ''}">${esc(ST[p.status]?.[0] || p.status)}</span>`;

  // ---------- início + formulário ----------
  async function telaInicio() {
    const c = await cfg(); const u = await eu();
    if (!c.aberto && !dono()) return `${CSS}<div class="pa"><section class="card"><h1>Projeto arquitetônico</h1><p class="muted">Em breve.</p></section></div>`;
    const topo = `${!c.aberto ? '<p class="pa-av"><b>Prévia, só você vê.</b> O público ainda não vê esta página. Abra em Projeto arquitetônico > Ajustes.</p>' : ''}
<section class="card"><h1>Projeto arquitetônico</h1><p class="pa-sub">Padrão Prefeitura de Rio Verde - GO. Você desenha a casa no papel, a lápis, do seu jeito. Nós conferimos pela lei do município, ajustamos o que precisar e explicamos cada mudança.</p>
<div class="pa-passos"><div><b>1. Dados</b>Tamanho do lote, proprietário e endereço.</div><div><b>2. Rascunho</b>Desenhe no papel e mande a foto.</div><div><b>3. Prévia</b>Você vê o 3D e as folhas do projeto, com as notas do que ajustamos.</div><div><b>4. Download</b>Gostou? Paga e baixa o projeto.</div></div>
<div class="pa-preco"><b>${brl(VALOR)}</b><span class="muted">só o projeto, sem ART: padrão prefeitura em PDF e arquivo do AutoCAD (DWG). Com ART, combine com o engenheiro pelo WhatsApp.</span></div>
<p class="pa-dica">Contratar o engenheiro (ART, acompanhamento da obra) é orçamento à parte, pelo WhatsApp. Tirar dúvidas sobre o projeto é grátis.</p>
${zapBtn(c, 'Olá! Tenho uma dúvida sobre o projeto arquitetônico do site Editora Digital.')}</section>
<section class="card"><h2>Modelo de rascunho a lápis</h2><p class="pa-dica" style="margin-top:0">Use papel quadriculado se tiver (1 quadradinho = 1 metro). Toque para ver grande.</p>
<div class="pa-mod"><a href="projetos/modelo-rascunho-12x30.jpg" target="_blank" rel="noopener"><img src="projetos/modelo-rascunho-12x30.jpg" alt="Modelo de rascunho, lote 12 x 30 m" loading="lazy"><span>Exemplo: lote 12 x 30 m</span></a><a href="projetos/modelo-rascunho-5x25.jpg" target="_blank" rel="noopener"><img src="projetos/modelo-rascunho-5x25.jpg" alt="Modelo de rascunho, lote 5 x 25 m" loading="lazy"><span>Exemplo: lote 5 x 25 m</span></a></div></section>`;
    if (!u) return `${CSS}<div class="pa">${topo}<section class="card"><h2>Comece agora</h2><p class="pa-dica" style="margin-top:0">Entre ou crie sua conta com e-mail para guardar o seu projeto.</p><a class="btn buy" href="#/entrar" data-pavolta="#/projeto">Entrar ou criar conta</a></section></div>`;
    const { data: meus } = await sb().from('projetos_pedidos').select('id').eq('uid', u.id).limit(1);
    return `${CSS}<div class="pa">${topo}
<form class="card" id="paform" novalidate><h2>Seus dados</h2>
<label>Tamanho do lote (frente x fundo)<input name="lote_txt" placeholder="ex.: 12 x 30" inputmode="decimal" required autocomplete="off"></label>
<div id="panorma">${blocoNorma(null)}</div>
<label>Nome completo do proprietário<input name="nome" autocomplete="name" required></label>
<div class="g2"><label>CPF do proprietário<input name="cpf" inputmode="numeric" placeholder="000.000.000-00" required></label>
<label>WhatsApp para contato<input name="zap" type="tel" inputmode="tel" placeholder="(64) 99999-1234" required></label></div>
<label>Cidade<input name="cidade" value="Rio Verde - GO" required></label>
<div class="g4"><label>Rua<input name="rua" required></label><label>Nº da casa<input name="numero" inputmode="numeric" placeholder="se tiver"></label><label>Quadra<input name="quadra" required></label><label>Lote<input name="lote" required></label></div>
<label>Bairro<input name="bairro" placeholder="opcional"></label>
<h2 style="margin-top:14px">Foto do rascunho</h2>
<label class="pa-drop">Toque para tirar a foto ou escolher da galeria (até 4)<input type="file" name="fotos" accept="image/*" multiple></label>
<div class="pa-fotos" id="pafotos"></div>
<label>Algum pedido a mais? (opcional)<textarea name="obs" rows="2" maxlength="400" placeholder="ex.: quero área gourmet no fundo"></textarea></label>
<p class="pa-dica">Seus dados ficam protegidos: só você e o engenheiro veem. O CPF vai só no carimbo do projeto, que a prefeitura exige. Calçada padrão de 2,50 m.</p>
<button class="btn buy" id="pagerar">Gerar projeto arquitetônico</button>
<p class="pa-dica">Você não paga nada agora. Paga só se gostar da prévia.</p></form>
${meus?.length ? '<p><a href="#/projeto/meus">Ver meus projetos</a></p>' : ''}</div>`;
  }

  let FOTOS = [];
  async function comprimir(file) {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui abrir a foto.')); i.src = URL.createObjectURL(file); });
    let lado = 1800, q = 0.82, out = '';
    for (let k = 0; k < 6; k++) {
      const s = Math.min(1, lado / Math.max(img.width, img.height)); const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      out = cv.toDataURL('image/jpeg', q); if (out.length < 2600000) break; lado *= 0.8; q -= 0.06;
    }
    URL.revokeObjectURL(img.src); return out;
  }
  document.addEventListener('input', ev => {
    const f = ev.target.form; if (!f || f.id !== 'paform') return;
    if (ev.target.name === 'lote_txt') { const box = document.getElementById('panorma'); if (box) box.innerHTML = blocoNorma(lerLote(ev.target.value)); }
  });
  document.addEventListener('change', async ev => {
    const t = ev.target; if (!t.form || t.form.id !== 'paform' || t.name !== 'fotos') return;
    const fs = [...(t.files || [])].slice(0, 4 - FOTOS.length); t.value = '';
    for (const f of fs) { try { FOTOS.push(await comprimir(f)); } catch (x) { aviso(x.message); } }
    const box = document.getElementById('pafotos'); if (box) box.innerHTML = FOTOS.map((d, i) => `<img src="${d}" alt="Foto ${i + 1} do rascunho" data-pafotodel="${i}" title="Toque para tirar">`).join('');
  });
  document.addEventListener('click', ev => {
    const d = ev.target.closest && ev.target.closest('[data-pafotodel]');
    if (d) { FOTOS.splice(+d.dataset.pafotodel, 1); d.remove(); document.querySelectorAll('[data-pafotodel]').forEach((e, i) => e.dataset.pafotodel = i); return; }
    const v = ev.target.closest && ev.target.closest('[data-pavolta]'); if (v) { try { ls.set('voltar', v.dataset.pavolta); } catch { } }
  });

  function lerForm(f) {
    const g = n => (f.elements[n]?.value || '').trim();
    const L = lerLote(g('lote_txt')); if (!L) throw new Error('Digite o tamanho do lote assim: 12 x 30.');
    const nome = g('nome').replace(/\s+/g, ' '); if (nome.length < 5 || nome.split(' ').length < 2) throw new Error('Digite o nome completo do proprietário.');
    if (!cpfOk(g('cpf'))) throw new Error('CPF inválido. Confira os números.');
    const zap = normZap(g('zap')); if (!zap) throw new Error('WhatsApp inválido. Use DDD + número, ex.: (64) 99999-1234.');
    const cidade = g('cidade') || 'Rio Verde - GO';
    for (const [n, r] of [['rua', 'a rua'], ['quadra', 'a quadra'], ['lote', 'o número do lote']]) if (!g(n)) throw new Error('Digite ' + r + '.');
    if (!FOTOS.length) throw new Error('Mande a foto do rascunho da casa.');
    const dados = { origem: 'site', lote_txt: `${br(L.fr, 2)} x ${br(L.fu, 2)} m`, testada: L.fr, fundo: L.fr, lado_esq: L.fu, lado_dir: L.fu, area_lote: +L.area.toFixed(2),
      proprietario: nome, cpf: dig(g('cpf')), whatsapp: zap, cidade_uf: cidade, rua: g('rua'), numero: g('numero'), quadra: g('quadra'), lote: g('lote'), bairro: g('bairro'),
      calcada: 2.5, tipo: 'terrea', obs_cliente: g('obs').slice(0, 400) };
    return { dados, titulo: `${nome} · Qd ${g('quadra')} Lt ${g('lote')}`.slice(0, 120), cidade: cidade.replace(/\s*-\s*GO$/i, '').slice(0, 60) || 'Rio Verde' };
  }
  let enviando = false;
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'paform') return; ev.preventDefault(); if (enviando) return;
    let p; try { p = lerForm(f); } catch (x) { return aviso(x.message); }
    const u = await eu(); if (!u) { try { ls.set('voltar', '#/projeto'); } catch { } location.hash = '#/entrar'; return; }
    const btn = document.getElementById('pagerar'); enviando = true; btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const { data, error } = await sb().from('projetos_pedidos').insert({ uid: u.id, publico: true, status: 'enviado', titulo: p.titulo, cidade: p.cidade, dados: p.dados }).select('id').single();
      if (error) throw error;
      for (let i = 0; i < FOTOS.length; i++) { const r = await sb().from('projetos_fotos').insert({ pedido_id: data.id, nome: `rascunho-${i + 1}.jpg`, img: FOTOS[i] }); if (r.error) throw r.error; }
      FOTOS = []; location.hash = '#/projeto/p/' + data.id;
    } catch (x) { aviso('Não consegui enviar: ' + (x.message || 'tente de novo.')); btn.disabled = false; btn.textContent = 'Gerar projeto arquitetônico'; }
    finally { enviando = false; }
  });

  // ---------- meus projetos ----------
  async function telaMeus() {
    const u = await eu(); if (!u) { try { ls.set('voltar', '#/projeto/meus'); } catch { } location.hash = '#/entrar'; return ''; }
    const { data } = await sb().from('projetos_pedidos').select('id,titulo,status,pago_em,criado_em').eq('uid', u.id).order('criado_em', { ascending: false });
    const it = (data || []).map(p => `<a class="card" href="#/projeto/p/${p.id}"><div><b>Pedido ${numPed(p.id)}</b><div class="pa-dica">${new Date(p.criado_em).toLocaleDateString('pt-BR')}</div></div>${selo(p)}</a>`).join('');
    return `${CSS}<div class="pa pa-lista"><h1>Meus projetos</h1>${it || '<p class="muted">Nenhum projeto ainda.</p>'}<p><a class="btn" href="#/projeto">Novo projeto</a></p></div>`;
  }

  // ---------- arquivos cifrados ----------
  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  async function abrirBin(arquivo, chave) {
    const r = await fetch(arquivo + '?t=' + Date.now()); if (!r.ok) throw new Error('arquivo não encontrado');
    const buf = new Uint8Array(await r.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', b64(chave), 'AES-GCM', false, ['decrypt']);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  }
  function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function mostrarPrevia(p) {
    const box = document.getElementById('paprev'); if (!box || !p.previa?.chave) return;
    for (const [i, im] of (p.previa.imagens || []).entries()) {
      const fig = box.querySelector(`[data-i="${i}"]`); if (!fig) continue;
      try { const b = await abrirBin(im.arquivo, p.previa.chave); const img = new Image(); img.alt = im.titulo || 'Prévia'; img.draggable = false; img.src = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); fig.prepend(img); fig.querySelector('.pa-dica')?.remove(); }
      catch { const d = fig.querySelector('.pa-dica'); if (d) d.textContent = 'Não consegui mostrar esta imagem. Atualize a página.'; }
    }
  }
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.pa-prev')) ev.preventDefault(); });

  // ---------- página do pedido ----------
  let vigia = null;
  async function telaPedido(id) {
    if (vigia) { clearInterval(vigia); vigia = null; }
    const u = await eu(); if (!u) { try { ls.set('voltar', '#/projeto/p/' + id); } catch { } location.hash = '#/entrar'; return ''; }
    const { data: p } = await sb().from('projetos_pedidos').select('id,uid,status,dados,obs,correcoes,previa,valor_cents,pago_em,projeto_id,criado_em').eq('id', id).maybeSingle();
    if (!p) return '<p class="empty">Projeto não encontrado.</p>';
    const c = await cfg(), d = p.dados || {}, ped = numPed(p.id), valor = VALOR;
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd ' + d.quadra : '', d.lote ? 'Lt ' + d.lote : '', d.bairro].filter(Boolean).join(', ');
    const fase = p.pago_em ? 4 : p.status === 'pronto' ? 3 : p.status === 'gerando' ? 2 : 1;
    const msg = `Olá! Sou ${d.proprietario || ''}, pedido ${ped} do projeto arquitetônico (Editora Digital). Tenho uma dúvida:`;
    const cab = `<section class="card"><h1>Pedido ${ped}</h1>${selo(p)}
<div class="pa-st">${['Recebido', 'Desenhando', 'Prévia pronta', 'Liberado'].map((t, i) => `<div class="${i < fase ? 'on' : ''}">${t}</div>`).join('')}</div>
<div class="pa-dados"><div>Proprietário<b>${esc(d.proprietario || '-')}</b></div><div>CPF<b>${esc(cpfMask(d.cpf) || '-')}</b></div><div>Lote<b>${esc(d.lote_txt || '-')}</b></div><div>Endereço<b>${esc(end || '-')}</b></div><div>Cidade<b>${esc(d.cidade_uf || 'Rio Verde - GO')}</b></div></div></section>`;
    let corpo = '';
    if (p.status === 'ajuste') corpo = `<section class="card"><h2>Falta uma informação</h2><p>${esc(p.obs || 'O engenheiro vai falar com você pelo WhatsApp.')}</p>${zapBtn(c, msg, 'Responder no WhatsApp')}</section>`;
    else if (p.status !== 'pronto') corpo = `<section class="card"><h2>Recebemos o seu rascunho</h2><p>O engenheiro está conferindo o seu desenho pela lei de Rio Verde e montando o projeto. Quando a prévia ficar pronta, ela aparece aqui e avisamos no seu WhatsApp ${esc(fmtZap(d.whatsapp))}.</p>
<p class="pa-dica">Você não paga nada agora. Guarde esta página: Minha conta > Projeto arquitetônico.</p>${zapBtn(c, msg)}</section>`;
    else {
      const cor = Array.isArray(p.correcoes) ? p.correcoes : [];
      const ims = p.previa?.imagens || [];
      const notas = cor.length ? `<section class="card"><h2>O que ajustamos no seu rascunho</h2><p class="pa-dica" style="margin-top:0">Pela lei de Rio Verde. Você não precisa desenhar de novo.</p><div class="pa-cor">${cor.map(n => `<article><h3>${esc(n.titulo)}</h3>${n.antes ? `<p><b>No rascunho:</b> ${esc(n.antes)}</p>` : ''}${n.depois ? `<p><b>No projeto:</b> ${esc(n.depois)}</p>` : ''}${n.porque ? `<p><b>Por quê:</b> ${esc(n.porque)}</p>` : ''}${n.norma ? `<p class="nm">${esc(n.norma)}</p>` : ''}</article>`).join('')}</div></section>`
        : '<section class="card"><h2>Seu rascunho já respeitava a norma</h2><p class="pa-dica" style="margin:0">Não precisamos mudar nada importante.</p></section>';
      const prev = ims.length ? `<section class="card"><h2>${p.pago_em ? 'Seu projeto' : 'Prévia do projeto'}</h2><div class="pa-prev" id="paprev">${ims.map((im, i) => `<figure data-i="${i}"><p class="pa-dica" style="padding:30px;text-align:center">Carregando…</p><figcaption>${esc(im.titulo || 'Folha')}</figcaption></figure>`).join('')}</div>
${p.pago_em ? '' : '<p class="pa-dica">Prévia com marca d\'água e em tamanho menor. O arquivo completo, sem marca, libera depois do pagamento.</p>'}</section>` : '';
      const pagar = p.pago_em ? `<section class="card"><h2>Pagamento confirmado</h2><p class="pa-dica" style="margin-top:0">Baixe os arquivos. Eles ficam guardados aqui na sua conta.</p>
<div class="pa-down"><button class="btn buy" data-pabaixa="pdf">${IBX}Baixar projeto (PDF)</button>${c.whatsapp ? `<a class="btn zap zapic" target="_blank" rel="noopener" aria-label="WhatsApp do engenheiro" href="${esc(zapUrl(c.whatsapp, msg))}">${IZ}</a>` : '<span></span>'}</div>
<div class="pa-bts" style="margin-top:8px"><button class="btn" data-pabaixa="dwg">${IBX}Baixar DWG (AutoCAD)</button><button class="btn" data-pabaixa="dxf">${IBX}Baixar DXF</button></div>
<p class="pa-dica">Precisa de engenheiro para a ART ou para acompanhar a obra? Peça um orçamento pelo WhatsApp.</p></section>`
        : `<section class="card" id="papagar"><h2>Gostou? Baixe o seu projeto</h2><div class="pa-preco"><b>${brl(valor)}</b><span class="muted">só o desenho: PDF padrão prefeitura e DWG do AutoCAD.</span></div>
<div class="pa-down" style="margin:10px 0"><button class="btn lock" disabled>${ICAD}Baixar projeto (libera após o pagamento)</button>${c.whatsapp ? `<a class="btn zap zapic" target="_blank" rel="noopener" aria-label="WhatsApp do engenheiro" href="${esc(zapUrl(c.whatsapp, msg))}">${IZ}</a>` : '<span></span>'}</div>
<div class="pa-bts"><button class="btn buy" data-papagar="pix">Pagar com Pix</button><button class="btn" data-papagar="cartao">Pagar com cartão</button></div>
<div id="papix"></div>
<p class="pa-dica">Tirar dúvidas com o engenheiro pelo WhatsApp é grátis. Contratar o engenheiro (ART, acompanhamento da obra) é orçamento à parte.</p></section>`;
      corpo = notas + prev + pagar;
      setTimeout(() => mostrarPrevia(p), 0);
      if (!p.pago_em) vigiar(p.id);
    }
    return `${CSS}<div class="pa">${cab}${corpo}<p><a href="#/projeto/meus">Meus projetos</a></p></div>`;
  }
  function vigiar(id) {
    if (vigia) clearInterval(vigia); let n = 0;
    vigia = setInterval(async () => {
      if (!location.hash.includes(id) || ++n > 400) { clearInterval(vigia); vigia = null; return; }
      if (n % 2 && !document.getElementById('papix')?.childElementCount) return; // sem Pix na tela: confere a cada 10 s
      try { const { data } = await sb().from('projetos_pedidos').select('pago_em').eq('id', id).maybeSingle(); if (data?.pago_em) { clearInterval(vigia); vigia = null; aviso('Pagamento confirmado! Pode baixar o seu projeto.'); if (typeof render === 'function') render(); } } catch { }
    }, 5000);
  }
  async function pagar(modo, btn) {
    const id = (location.hash.match(/#\/projeto\/p\/([0-9a-f-]{36})/i) || [])[1]; if (!id) return;
    const txt = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
    try {
      const { data, error } = await sb().functions.invoke('mp-projeto', { body: { pedido: id, modo } });
      if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui agora. Tente de novo.'); }
      if (data.pago) { if (typeof render === 'function') render(); return; }
      if (data.url) { location.href = data.url; return; }
      const box = document.getElementById('papix');
      box.innerHTML = `<div class="pa-pix card"><h2>Pix de ${brl(data.total)}</h2>${data.qr ? `<img alt="QR Code do Pix" src="data:image/png;base64,${data.qr}">` : ''}
<p class="pa-dica">Abra o app do seu banco, escolha Pix copia e cola e cole o código. Vale por 30 minutos. A liberação é automática.</p>
<textarea readonly rows="3">${esc(data.codigo)}</textarea><button class="btn" data-pacopia>Copiar código Pix</button></div>`;
      vigiar(id);
    } catch (x) { aviso(x.message); }
    finally { btn.disabled = false; btn.textContent = txt; }
  }
  async function baixarArq(tipo, btn) {
    const id = (location.hash.match(/#\/projeto\/p\/([0-9a-f-]{36})/i) || [])[1]; if (!id) return;
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Baixando…';
    try {
      const { data: p } = await sb().from('projetos_pedidos').select('projeto_id,dados').eq('id', id).maybeSingle();
      const { data: a, error } = await sb().from('projetos_arq').select('arquivo,dxf,dwg,chave,nome').eq('id', p?.projeto_id || '-').maybeSingle();
      if (error || !a) throw new Error('Arquivo ainda não liberado. Se você acabou de pagar, espere um minuto e tente de novo.');
      const arq = tipo === 'pdf' ? a.arquivo : tipo === 'dwg' ? a.dwg : a.dxf;
      if (!arq) throw new Error(tipo === 'dwg' ? 'O DWG deste projeto vai por WhatsApp. Fale com o engenheiro.' : 'Arquivo não encontrado.');
      const b = await abrirBin(arq, a.chave);
      const base = 'PROJETO_' + String(p?.dados?.proprietario || numPed(id)).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 40);
      const tipos = { pdf: ['application/pdf', '.pdf'], dwg: ['application/zip', '.zip'], dxf: ['application/dxf', '.dxf'] };
      baixar(new Blob([b], { type: tipos[tipo][0] }), base + tipos[tipo][1]);
    } catch (x) { aviso(x.message || 'Não consegui baixar.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }
  document.addEventListener('click', async ev => {
    const t = ev.target.closest && ev.target.closest('[data-papagar],[data-pabaixa],[data-pacopia]'); if (!t) return;
    ev.preventDefault();
    if (t.dataset.papagar) return pagar(t.dataset.papagar, t);
    if (t.dataset.pabaixa) return baixarArq(t.dataset.pabaixa, t);
    const ta = t.parentNode.querySelector('textarea');
    try { await navigator.clipboard.writeText(ta.value); aviso('Código Pix copiado. Cole no app do seu banco.'); } catch { ta.select(); document.execCommand('copy'); aviso('Código copiado.'); }
  });

  // ---------- dono: pedidos do público e ajustes ----------
  async function telaAdmin() {
    if (!dono()) { location.hash = '#/entrar'; return ''; }
    const c = await cfg(true);
    const { data } = await sb().from('projetos_pedidos').select('id,titulo,status,pago_em,criado_em,dados').eq('publico', true).order('criado_em', { ascending: false }).limit(80);
    const linhas = (data || []).map(p => { const d = p.dados || {}; const z = d.whatsapp ? zapUrl(d.whatsapp, `Olá, ${String(d.proprietario || '').split(' ')[0]}! A prévia do seu projeto arquitetônico (pedido ${numPed(p.id)}) está pronta: https://editoradigital.github.io/projeto/#/p/${p.id}`) : '';
      return `<tr><td><b>${numPed(p.id)}</b><br>${esc(d.proprietario || '')}<br><span class="pa-dica">${new Date(p.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(d.lote_txt || '')}</span></td><td>${selo(p)}</td>
<td><a href="/projeto/#/p/${p.id}">Ver como o cliente</a><br><a href="#/projetos/rv/${p.id}">Fotos e dados</a>${z ? `<br><a target="_blank" rel="noopener" href="${esc(z)}">Avisar no WhatsApp</a>` : ''}</td></tr>`; }).join('');
    return `${CSS}<div class="pa pa-adm"><h1>Projeto arquitetônico</h1><p class="pa-dica">Pedidos do público. Para desenhar, peça no chat: "desenha o projeto do pedido ${'XXXX'}".</p>
<form class="card" id="paajuste"><h2>Ajustes</h2>
<label>Seu WhatsApp (aparece para o cliente tirar dúvidas)<input name="whatsapp" type="tel" inputmode="tel" placeholder="(64) 99999-1234" value="${esc(fmtZap(c.whatsapp))}"></label>
<label class="lin"><input type="checkbox" name="aberto"${c.aberto ? ' checked' : ''}> Mostrar o botão "Projeto arquitetônico" para o público</label>
<button class="btn">Salvar ajustes</button></form>
<section class="card"><h2>Pedidos</h2>${linhas ? `<table>${linhas}</table>` : '<p class="muted">Nenhum pedido ainda.</p>'}</section>
<p><a href="/projeto/">Ver o site do público</a></p></div>`;
  }
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'paajuste') return; ev.preventDefault(); if (!dono()) return;
    const bruto = f.elements.whatsapp.value.trim(), z = normZap(bruto);
    if (bruto && !z) return aviso('WhatsApp inválido. Use DDD + número.');
    if (f.elements.aberto.checked && !z) return aviso('Coloque seu WhatsApp antes de abrir para o público.');
    const btn = f.querySelector('button'); btn.disabled = true;
    try {
      const { error } = await sb().from('projetos_config').upsert({ chave: 'publico', valor: { aberto: f.elements.aberto.checked, whatsapp: z }, atualizado_em: new Date().toISOString() });
      if (error) throw error; await cfg(true); aviso('Ajustes salvos.'); if (typeof render === 'function') render();
    } catch { aviso('Não consegui salvar. Entre como dono e tente de novo.'); btn.disabled = false; }
  });

  // Projeto arquitetônico saiu da Editora: tudo (inclusive o painel do dono) abre no site próprio.
  const SITE_PROJ = '/projeto/';
  R.projeto = async (qs, a, b) => {
    location.replace(SITE_PROJ + (a === 'admin' ? '#/admin' : a === 'meus' ? '#/meus' : a === 'p' && b ? '#/p/' + b : '#/'));
    return '<p class="muted" style="padding:30px;text-align:center">Abrindo…</p>';
  };
  window.__paLerLote = lerLote; window.__paRegras = regras;
})();
