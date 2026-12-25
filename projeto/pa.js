// Site "Projeto Arquitetônico": pedido público de projeto padrão Prefeitura de Rio Verde.
// Mesmo banco (Supabase) e mesmo pagamento (função mp-projeto, Mercado Pago) da WF Engenharia.
// Rotas: #/ (início), #/novo (formulário em 3 etapas), #/entrar, #/meus, #/p/<id> (pedido, prévia, pagamento, download).
(function () {
  'use strict';
  // página antiga guardada no celular: se o site já tem versão nova do pa.js, recarrega uma vez sozinho
  const VER = ((document.currentScript && document.currentScript.src || '').match(/[?&]v=(\d+)/) || [])[1];
  if (VER) fetch('index.html?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
    const m = (t.match(/pa\.js\?v=(\d+)/) || [])[1];
    if (m && m !== VER && sessionStorage.getItem('pa_rel') !== m) { sessionStorage.setItem('pa_rel', m); const u = new URL(location.href); u.searchParams.set('v', m); location.replace(u.href); }
  }).catch(() => {});
  const URL_SB = 'https://srupdryynsnkqfgzcnqm.supabase.co';
  const KEY = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ';
  const ARQ = 'https://editoradigital.github.io/'; // onde ficam as prévias e os arquivos cifrados (.bin)
  const VALOR = 130000; // 25/12/2026 (Eng. Willian): R$ 1.300 o projeto gerado pelo rascunho, só o projeto, sem ART (antes R$ 300)
  const sb = window.supabase.createClient(URL_SB, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  // 21/12/2026 (Eng. Willian: conferidor de erros do site em tempo real): todo erro de JavaScript, do 3D, do PDF/DWG
  // ou da geração vai para a tabela erros_site (sem nome, CPF ou e-mail), no máximo 6 por visita; o dono vê na Central.
  let _nErr = 0; const _vistos = new Set();
  function registrarErro(origem, msg, onde) {
    try { const m = String(msg || '').slice(0, 300), k = origem + '|' + m; if (!m || _vistos.has(k) || ++_nErr > 6 || /ResizeObserver|Script error\.?$/i.test(m)) return; _vistos.add(k);
      const pedido = (location.hash.match(/#\/p\/([0-9a-f-]{36})/i) || [])[1] || null;
      sb.from('erros_site').insert({ origem, msg: m, onde: String(onde || '').slice(0, 200) || null, pagina: (location.pathname.split('/').pop() + location.hash.replace(/[0-9a-f-]{36}/gi, ':id')).slice(0, 120), pedido, navegador: navigator.userAgent.slice(0, 120) }).then(() => {}, () => {}); } catch { }
  }
  window.addEventListener('error', e => registrarErro('js', e.message, (e.filename || '').split('/').pop() + ':' + (e.lineno || 0)));
  window.addEventListener('unhandledrejection', e => registrarErro('promessa', e.reason?.message || String(e.reason || '')));
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dig = v => String(v || '').replace(/\D/g, '');
  const num = v => { const n = parseFloat(String(v ?? '').trim().replace(/\./g, (m, i, s) => (s.includes(',') ? '' : '.')).replace(',', '.')); return isFinite(n) && n > 0 ? n : NaN; };
  const br = (v, n = 2) => isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }) : '-';
  const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const normZap = v => { let d = dig(v); if (d.length === 10 || d.length === 11) d = '55' + d; return /^55\d{10,11}$/.test(d) ? d : ''; };
  const fmtZap = d => d ? `(${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}` : '';
  const numPed = id => String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  const zapUrl = (n, t) => `https://wa.me/${n}?text=${encodeURIComponent(t)}`;
  function cpfOk(c) { c = dig(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false; const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; }
  const cpfMask = c => { c = dig(c); return c.length === 11 ? `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**` : ''; };
  const cpfFmt = v => { const d = dig(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/(\d{3})\.(\d{3})\.(\d{3})(\d{1,2})/, '$1.$2.$3-$4'); };
  const zapFmt = v => { const d = dig(v).slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`; };
  let tt; const aviso = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3800); };
  async function eu() { try { return (await sb.auth.getSession()).data.session?.user || null; } catch { return null; } }

  // ---------- ícones ----------
  const IAV = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3 2 20h20L12 3zm0 6v5m0 3v.01"/></svg>';
  const IZ = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
  const ICAD = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const ICK = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  const IPDF = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 14h8M8 17h5"/></svg>';
  const IBX = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
  const IOK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
  const ICAM = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

  // ---------- ajustes (WhatsApp do engenheiro) ----------
  let CFG = null;
  try { CFG = JSON.parse(localStorage.getItem('paCfg') || 'null'); } catch { }
  async function cfg(forcar) {
    if (CFG && !forcar && CFG._t > Date.now() - 60000) return CFG;
    try {
      const { data } = await sb.from('projetos_config').select('valor').eq('chave', 'publico').maybeSingle();
      CFG = { aberto: false, whatsapp: '', ...(data?.valor || {}), _t: Date.now() };
      try { localStorage.setItem('paCfg', JSON.stringify(CFG)); } catch { }
    } catch { CFG = CFG || { aberto: false, whatsapp: '' }; }
    rodape(); return CFG;
  }
  function rodape() {
    const a = $('#rodzap'); if (!a || !CFG?.whatsapp) return;
    a.href = zapUrl(CFG.whatsapp, 'Olá! Tenho uma dúvida sobre o projeto arquitetônico.'); a.hidden = false;
  }
  const zapBtn = (c, txt, rot = 'Tirar dúvidas com o engenheiro (grátis)') => c?.whatsapp ? `<a class="bt bt-z bt-w" target="_blank" rel="noopener" href="${esc(zapUrl(c.whatsapp, txt))}">${IZ}${esc(rot)}</a>` : '';

  // ---------- norma de Rio Verde (Lei 5.478/2008, Tabela I; Código de Obras; LC 294/2023) ----------
  function regras(L) {
    // lote estreito (5 x 25 até 6,99 de frente): modelo do projeto aprovado em Rio Verde
    const prof = L.fr ? L.area / L.fr : 0, estreito = L.fr >= 4.99 && L.fr < 7;
    const calc = ['Calçada', '2,50 m', 'Ipê-mirim junto ao meio-fio, rampa do carro só na linha do meio-fio e faixa livre para cadeirante.'];
    const ocup = ['Área no chão', 'até ' + br(L.area * 0.7, 0) + ' m²', '70% do lote. É o máximo que a casa pode ocupar.'];
    const r = estreito ? [
      ['Onde fica a casa', 'No fundo', 'Encosta no fundo e num lado, na parede sem janela. A garagem fica na frente.'],
      ['Afastamento', '1,50 m', 'Só do lado das janelas, para entrar luz e ar.'],
      ocup,
      ['Área verde', br(L.area * 0.2, 0) + ' m²', '20% do lote, de grama ou terra. Garagem com placas e grama conta.'],
      ['Caixa de recarga', 'Na frente', 'Guarda a água da chuva, ao lado da garagem.'],
      calc
    ] : [
      ['Recuo da frente', '3,00 m', 'A casa fica 3 m para dentro do lote.'],
      ['Afastamento', '1,50 m', 'Dos vizinhos, na parede com janela. Sem janela pode encostar.'],
      ocup,
      ['Área verde', br(L.area * 0.2, 0) + ' m²', '20% do lote, de grama ou terra, para a chuva entrar.'],
      ['Caixa de recarga', 'Inclusa', 'Guarda a água da chuva. Já vai no projeto.'],
      calc
    ];
    const av = [];
    if (L.fr && (L.fr < 4.99 || prof < 24.99)) av.push('Lote menor que 5 x 25 m. O engenheiro confere na certidão de uso do solo antes de desenhar.');
    return { r, av };
  }

  // ---------- roteador ----------
  const rotas = {};
  let vigia = null;
  async function render() {
    if (typeof fecharCad === 'function') fecharCad();
    if (vigia) { clearInterval(vigia); vigia = null; }
    const [a = '', b = ''] = location.hash.replace(/^#\/?/, '').split(/[/?]/);
    document.querySelectorAll('[data-rota]').forEach(el => el.classList.toggle('ativo', el.dataset.rota === a));
    const fn = rotas[a] || rotas[''];
    try { const html = await fn(b); if (html != null) { app.innerHTML = html; } }
    catch (x) { console.error(x); app.innerHTML = '<div class="cx vazio"><h2>Algo deu errado</h2><p class="mut">Atualize a página e tente de novo.</p></div>'; }
    if (!location.hash.includes('#/novo') && !_rolarPara) window.scrollTo(0, 0);
    if (_rolarPara) { const el = document.getElementById(_rolarPara); _rolarPara = null; if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); }
    pos();
  }
  let _rolarPara = null, _pos = [];
  const pos = () => { const f = _pos; _pos = []; f.forEach(fn => { try { fn(); } catch (x) { console.error(x); } }); };
  window.addEventListener('hashchange', render);

  // ---------- início: carrossel de projetos prontos + loja + projeto sob medida ----------
  let ADM = null, COMOCLI = false; // COMOCLI: o dono vê a tela do pedido como o cliente vê
  async function souAdm() {
    if (ADM !== null) return ADM;
    const u = await eu(); if (!u) return (ADM = false);
    try { const { data } = await sb.rpc('is_admin'); ADM = data === true; } catch { ADM = false; }
    if (ADM) try { localStorage.setItem('paDono', '1'); } catch { } // o dono não entra na contagem de visitas
    const lk = $('#admlk'); if (lk) lk.hidden = !ADM;
    return ADM;
  }
  async function contaIc() { const u = await eu(), a = $('#contalk'); if (!a) return; a.querySelector('.conta-on').hidden = !u; a.setAttribute('aria-label', u ? 'Minha conta' : 'Entrar ou criar conta'); a.title = u ? 'Minha conta' : 'Entrar'; }
  sb.auth.onAuthStateChange(() => { ADM = null; setTimeout(souAdm, 0); setTimeout(contaIc, 0); });
  setTimeout(contaIc, 0);
  const LJ_CAMPOS = 'id,titulo,resumo,descricao,area,terreno,lote,quartos,suites,banheiros,vagas,tipo,preco_cents,capa,imagens,conteudo,arq_id,publicado,ordem';
  async function lojaItens() {
    try { const { data } = await sb.from('projetos_loja').select(LJ_CAMPOS).order('ordem').order('titulo'); return data || []; } catch { return []; }
  }
  const lojaImg = p => ARQ + String(p || '').replace(/^\/+/, '');
  const qt = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  // medida do lote como ele escreve: largura x comprimento, ex. 10x30m (nunca só m², a largura muda tudo)
  const loteMed = it => { const n = String(it.lote || '').match(/\d+(?:[.,]\d+)?/g); if (!n || n.length < 2) return ''; const f = x => String(+x.replace(',', '.')).replace('.', ','); return f(n[0]) + 'x' + f(n[1]) + 'm'; };
  const fichaTxt = it => [it.area ? br(+it.area, (+it.area) % 1 ? 2 : 0) + ' m²' : '', it.quartos ? qt(it.quartos, 'quarto', 'quartos') : '', it.suites ? qt(it.suites, 'suíte', 'suítes') : '', loteMed(it) ? 'lote ' + loteMed(it) : ''].filter(Boolean).join(' · ');
  const CAR_EX = [['casa-exemplo', 'Vista 3D do projeto', 'Vista 3D de uma casa térrea moderna com platibanda, porta de madeira ripada, muro e portão'], ['car-fachada', 'Fachada em 3D', 'Fachada de casa moderna em 3D: portão preto, porta de madeira ripada e jardim'], ['car-aerea', 'Vista aérea em 3D', 'Vista aérea em 3D de uma casa térrea com piscina e quadra de beach tennis no fundo do lote'], ['car-fundo', 'Fundos com piscina em 3D', 'Fundos de casa moderna em 3D, com piscina, jardim e quadra'], ['car-cortes', 'Cortes do projeto · toque para ampliar', 'Corte longitudinal AA e corte transversal BB de uma casa térrea, no padrão da prefeitura', 'img/car-cortes-g.jpg?v=1'], ['folha-wf', 'Projeto padrão prefeitura · toque para ampliar', 'Folha A1 de projeto no padrão da prefeitura: planta baixa, cobertura, cortes, fachada, 3D e carimbo WF Engenharia', 'img/folha-wf-g.jpg?v=4'], ['folha-aprovada', 'Projeto padrão prefeitura · toque para ampliar', 'Exemplo de folha A1 no padrão da prefeitura: planta baixa, cobertura, cortes, fachada, 3D, quadros e carimbo', 'img/folha-aprovada-g.jpg?v=9']];
  let _carT = 0;
  function carrossel() {
    clearInterval(_carT); const c = $('#car'); if (!c) return; const t = c.querySelector('.car-t'), ds = [...c.querySelectorAll('[data-car]')], n = ds.length;
    const atual = () => Math.round(t.scrollLeft / t.clientWidth);
    const ir = k => t.scrollTo({ left: ((k + n) % n) * t.clientWidth, behavior: 'smooth' });
    t.addEventListener('scroll', () => { const k = atual(); ds.forEach((d, i) => d.classList.toggle('on', i === k)); }, { passive: true });
    ds.forEach(d => d.onclick = () => { ir(+d.dataset.car); reinicia(); });
    const reinicia = () => { clearInterval(_carT); _carT = setInterval(() => { if (!document.body.contains(t)) return clearInterval(_carT); if (!document.hidden) ir(atual() + 1); }, 4000); };
    t.addEventListener('touchstart', reinicia, { passive: true }); reinicia();
  }
  const cartaoLoja = it => { const [fr, fu] = loteNums(it); return `<a class="lj-c" href="#/loja/${esc(it.id)}" data-fr="${fr}" data-fu="${fu}" data-q="${+it.quartos || 0}" data-t="${/^fab-gal-/.test(it.id) || /galp/i.test(it.tipo || '') ? 'g' : /^fab-ap-/.test(it.id) ? 'a' : 'm'}" data-s="${esc(semAc([it.titulo, it.tipo, it.resumo, /^fab-ap-/.test(it.id) ? 'alto padrao luxo' : ''].join(' ')))}"><span class="lj-im"><img src="${esc(lojaImg(it.capa))}?v=2" alt="${esc(it.titulo)}" loading="lazy" width="1200" height="900">${it.publicado ? '' : '<i class="lj-rasc">Rascunho · só você vê</i>'}</span>
<span class="lj-tx"><b>${esc(it.titulo)}</b><small>${esc(fichaTxt(it))}</small><span class="lj-pr">${it.preco_cents ? brl(it.preco_cents) : 'Ver planta e 3D'}</span></span></a>`; };
  // 24/12/2026 (Eng. Willian): busca pela medida do lote. Mostra as casas que cabem no lote (frente e fundo até a medida digitada), da mais parecida para a menos.
  const semAc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const loteNums = it => { const m = String(it.lote || '').replace(/,/g, '.').match(/([\d.]+)\s*x\s*([\d.]+)/i); return m ? [+m[1], +m[2]] : [0, 0]; };
  // 25/12/2026 (Eng. Willian): só a caixa da medida do lote, sem filtros de quartos/tipo/botões. Aceita 12x25, 12 x 25, 12X25, 12*25, 12 25, 12,25, 12 por 25 e 12,5x25.
  const lerLote = v => {
    let t = String(v || '').toLowerCase().replace(/[×*]/g, 'x').replace(/\bpor\b/g, 'x').replace(/\s+/g, ' ').trim();
    if (!/x/.test(t)) { if (/\d\s+\d/.test(t)) t = t.replace(/(\d)\s+(?=\d)/, '$1x'); else { const vs = (t.match(/,/g) || []).length; if (vs) t = t.replace(/,(?=[^,]*$)/, 'x'); } }
    const n = t.replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*(?:x\s*(\d+(?:\.\d+)?))?/);
    return n ? [+n[1], n[2] ? +n[2] : 0] : [0, 0];
  };
  function lojaBusca() {
    const g = $('#ljgrade'); if (!g) return; const cs = [...g.children], PAG = 24; let lim = PAG;
    const ap = () => {
      const v = $('#ljlote').value, [F, P] = /\d/.test(v) ? lerLote(v) : [0, 0];
      // 25/12/2026 (Eng. Willian pesquisou "galpão" e não achou): sem número, a mesma caixa busca por palavra (galpão, suíte, gourmet, alto padrão...)
      const pal = /\d/.test(v) ? [] : semAc(v).split(/\s+/).filter(w => w.length > 1).map(w => w.replace(/(oes|aes|s)$/, ''));
      let ok = cs.filter(c => pal.every(w => c.dataset.s.includes(w))).filter(c => !F || (+c.dataset.fr <= F + 0.01 && (!P || +c.dataset.fu <= P + 0.01) && F - +c.dataset.fr <= 4));
      if (F) ok.sort((a, b) => (F - a.dataset.fr) - (F - b.dataset.fr) || (P ? (P - a.dataset.fu) - (P - b.dataset.fu) : 0));
      cs.forEach(c => { c.hidden = true; }); ok.forEach((c, i) => { g.appendChild(c); c.hidden = i >= lim; });
      $('#ljn').textContent = ok.length + (ok.length === 1 ? ' projeto' : ' projetos'); $('#ljnada').hidden = ok.length > 0; $('#ljmais').hidden = ok.length <= lim;
    };
    $('#ljlote').addEventListener('input', () => { lim = PAG; ap(); });
    $('#ljbusca').addEventListener('submit', e => { e.preventDefault(); $('#ljlote').blur(); });
    $('#ljmais').addEventListener('click', () => { lim += PAG; ap(); }); ap();
  }
  rotas[''] = async () => {
    const [its, adm] = await Promise.all([lojaItens(), souAdm()]);
    const vis = its.filter(it => it.publicado || adm);
    _pos.push(carrossel); _pos.push(lojaBusca);
    const sl = [
      // o carrossel mostra só os exemplos; os projetos à venda ficam na loja, embaixo
      ...CAR_EX.map(([f, cap, alt, zm]) => { const im = `<img src="img/${f}.jpg?v=10" srcset="img/${f}-720.jpg?v=10 720w, img/${f}.jpg?v=10 1200w" sizes="(max-width:820px) 100vw, 760px" alt="${alt}" width="1200" height="800" loading="lazy">`; return `<figure class="car-i">${zm ? `<a href="${zm}" data-zoom="folha" aria-label="Ampliar a folha do projeto">${im}</a>` : im}<figcaption><b>${cap}</b></figcaption></figure>`; })];
    return `<section class="sec ini lj-ini" id="modelos">
<div class="hero-bp"><div class="hero-bp-in"><div class="lj-hero"><div class="bp-cab"><h1>Crie seu rascunho e receba seu projeto</h1><p>Desenhe a casa no papel, tire uma foto e receba o projeto no padrão da prefeitura da sua cidade, em PDF e DWG, em menos de 24 horas.</p><span class="bp-tags" aria-label="Arquivos: PDF, DWG, AutoCAD"><i>PDF</i><i>DWG</i><i class="bp-cad">AutoCAD</i></span><p class="bp-sing">Bem-vindos à singularidade</p><p class="bp-ia">Projetos feitos com inteligência artificial e revisados por engenheiro civil.</p><p class="bp-ia bp-autor">Desenvolvido pelo <b>Eng. Willian Felipe de Oliveira</b></p></div><a class="bt bt-p bt-ver bp-bt" href="#/novo">Começar meu projeto<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>
<div class="car" id="car" aria-roledescription="carrossel"><div class="car-t">${sl.join('')}</div><div class="car-d">${sl.map((_, k) => `<button type="button" data-car="${k}" aria-label="Imagem ${k + 1}"${k ? '' : ' class="on"'}></button>`).join('')}</div></div></div></div>
${vis.length ? `<div class="lj-top" id="loja"><h2>Projetos prontos</h2><span class="mut peq" id="ljn">${vis.length} ${vis.length === 1 ? 'projeto' : 'projetos'}</span></div>
<form class="lj-busca" id="ljbusca" role="search" action="#"><label class="lj-b1"><span>Medida do lote</span><input id="ljlote" type="search" inputmode="text" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ex.: 10x25 ou galpão" aria-label="Medida do lote (frente x fundo) ou palavra, como galpão"></label></form>
<div class="lj-grade" id="ljgrade">${vis.map(cartaoLoja).join('')}</div><p class="mut lj-nada" id="ljnada" hidden>Ainda não temos projeto pronto para essa busca. <a href="#/novo">Faça o seu projeto sob medida</a>.</p><p class="lj-mais"><button type="button" class="bt" id="ljmais" hidden>Ver mais projetos</button></p>` : ''}
<div class="lj-sob" id="sobmedida"><div class="lj-sob-tx"><span class="tag">Sob medida</span><h2>Quer um projeto do seu jeito?</h2><p>Desenhe a casa no papel, tire uma foto e mande. O projeto sai no padrão da prefeitura da sua cidade, já conferido pela lei. Você vê tudo antes de pagar.</p>
<p class="sob-mods"><b>Modelos de rascunho:</b> faça o seu parecido. Com medidas ou simples, os dois servem.</p></div>
<div class="lj-mods"><a class="modelo lj-mod" href="img/rascunho-10x25.jpg?v=2" data-zoom><img src="img/rascunho-10x25-p.jpg?v=2" alt="Modelo de rascunho com medidas, terreno 10 x 25 m" loading="lazy"><span>Com medidas</span></a><a class="modelo lj-mod" href="img/rascunho-simples.jpg?v=1" data-zoom><img src="img/rascunho-simples-p.jpg?v=1" alt="Modelo de rascunho simples, parede em uma linha" loading="lazy"><span>Simples</span></a><p class="mut peq">Toque para ampliar</p></div></div>
${adm ? '<p class="lj-adm"><a class="bt bt-sm" href="#/admin">Painel do dono</a></p>' : ''}</section>`;
  };

  // ---------- página do projeto pronto: só ver (com marca d'água); download só depois do pagamento ----------
  async function lojaCompra(id) {
    const u = await eu(); if (!u) return null;
    try { const { data } = await sb.from('projetos_compras').select('id,pago_em').eq('uid', u.id).eq('item', id).not('pago_em', 'is', null).limit(1); return data?.[0] || null; } catch { return null; }
  }
  // 23/12/2026 (Eng. Willian): projetos prontos com o passeio 3D aberto ao público (só ver, sem baixar)
  const LOJA_3D = new Set(['sobrado-12x35', 'casa-15x50', 'casa-12x30', 'casa-10x25']);
  const tem3d = id => LOJA_3D.has(id) || /^fab-/.test(id); // 24/12/2026: as casas da fábrica já saem com o 3D (modo jogo e vista 360) aberto a qualquer visitante
  const lojaDaTela = () => (location.hash.match(/#\/loja\/([a-z0-9-]{3,40})/) || [])[1];
  rotas.loja = async id => {
    if (!/^[a-z0-9-]{3,40}$/.test(id || '')) { location.hash = '#/'; return null; }
    const [adm, c] = await Promise.all([souAdm(), cfg()]);
    const { data: it } = await sb.from('projetos_loja').select(LJ_CAMPOS).eq('id', id).maybeSingle();
    if (!it || (!it.publicado && !adm)) return '<div class="cx vazio"><h2>Projeto não encontrado</h2><p class="mut">Ele pode ter saído da loja.</p><a class="bt" href="#/">Ver os projetos</a></div>';
    const pago = await lojaCompra(id);
    const ims = [{ t: 'Vista do projeto', p: it.capa, g: it.capa }, ...(Array.isArray(it.imagens) ? it.imagens : [])];
    const ficha = [['Área construída', it.area ? br(+it.area) + ' m²' : ''], ['Lote', loteMed(it)], ['Quartos', it.quartos ? String(it.quartos) : ''], ['Suítes', it.suites ? String(it.suites) : ''], ['Banheiros', it.banheiros ? String(it.banheiros) : ''], ['Vagas', it.vagas ? String(it.vagas) : '']].filter(x => x[1]);
    const msg = `Olá! Tenho uma dúvida sobre o projeto pronto "${it.titulo}".`;
    const msgArt = `Olá, vi o projeto "${it.titulo}" e quero um orçamento de responsabilidade técnica.`;
    const zapic = c?.whatsapp ? `<a class="bt bt-z zapic" target="_blank" rel="noopener" aria-label="WhatsApp do engenheiro" href="${esc(zapUrl(c.whatsapp, msg))}">${IZ}</a>` : '<span></span>';
    // 23/12/2026 (Eng. Willian: "conseguiria ver a planta baixa ... mas não conseguiria fazer o download, mas sim visualizar"): sem preço, o projeto
    // fica só na vitrine para ver (folhas com marca d'água e passeio 3D), sem pagamento e sem download
    const soVer = !it.preco_cents && !adm;
    const compra = soVer ? `<section class="cx lj-buy"><h2>Projeto para ver</h2><p class="mut">Veja a planta, as folhas e a casa em 3D. Este projeto é só para ver e não fica para baixar.</p>
<p>Quer um projeto parecido, do seu jeito? Desenhe no papel, tire uma foto e mande.</p><div class="down"><a class="bt bt-p" href="#/novo">Começar meu projeto</a>${zapic}</div></section>` : pago ? `<section class="cx lj-buy"><h2>Projeto liberado</h2><p class="mut peq" style="margin:0">Você comprou este projeto. O arquivo fica guardado aqui na sua conta.</p>
<div class="down"><button class="bt bt-p" data-ljbaixa="${esc(it.id)}">${IBX}Baixar projeto (PDF)</button>${zapic}</div>
${!it.arq_id ? `<button class="bt bt-w" data-ljdxf="${esc(it.id)}">${IBX}Arquivo do AutoCAD (DXF)</button>` : ''}
${avisoArt(it.arq_id ? 'PDF com a folha da prefeitura, fachada e 3D' : 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo do AutoCAD (DXF) para editar', c?.whatsapp ? zapUrl(c.whatsapp, msgArt) : '', true)}</section>`
      : `<section class="cx lj-buy" id="pagar"><div class="preco"><b>${it.preco_cents ? brl(it.preco_cents) : 'Sem preço'}</b><span class="mut">${it.arq_id ? "PDF da folha A1 completa, sem marca d'água." : "PDF da folha A1 completa e arquivo do AutoCAD, sem marca d'água."}</span></div>
<div class="down"><button class="bt bt-lock" disabled>${ICAD}Download libera após o pagamento</button>${zapic}</div>
${it.publicado ? `<div class="bts2"><button class="bt bt-p" data-ljpagar="pix">Pagar com Pix</button><button class="bt" data-ljpagar="cartao">Pagar com cartão</button></div>` : '<p class="alerta">Rascunho: ainda não está à venda. Publique no quadro do dono, logo abaixo.</p>'}
<div id="pix"></div>${avisoArt(it.arq_id ? 'PDF com a folha da prefeitura, fachada e 3D' : 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo do AutoCAD (DXF) para editar', c?.whatsapp ? zapUrl(c.whatsapp, msgArt) : '')}</section>`;
    const admBox = adm ? `<section class="cx lj-admbox"><h2>Só você vê · dono</h2><form id="ljform" novalidate>
${campo('Nome do projeto', 'titulo', `maxlength="80" value="${esc(it.titulo)}"`)}
${campo('Resumo', 'resumo', `maxlength="160" value="${esc(it.resumo || '')}"`)}
<div class="g2">${campo('Preço (R$)', 'preco', `inputmode="decimal" value="${it.preco_cents ? br(it.preco_cents / 100) : ''}"`)}<label class="campo lj-pub"><span>Na loja</span><span class="lj-sw"><input type="checkbox" name="publicado" ${it.publicado ? 'checked' : ''}> Publicado</span></label></div>
<div class="bts2"><button class="bt bt-p">Salvar</button><button type="button" class="bt" data-ljbaixa="${esc(it.id)}">${IBX}PDF sem marca</button></div></form></section>` : '';
    if (!pago && it.publicado && !soVer) _pos.push(() => lojaVigiar(id));
    return `<p class="lj-volta"><a href="#/">‹ Todos os projetos</a></p>
<section class="lj-pdp"><div class="lj-gal">${ims.map((m, i) => `<a class="lj-f${i ? '' : ' um'}" href="${esc(lojaImg(m.g || m.p))}?v=2" data-zoom="folha" aria-label="Ampliar: ${esc(m.t)}"><img src="${esc(lojaImg(m.p))}?v=2" alt="${esc(m.t)}" draggable="false"${i ? ' loading="lazy"' : ''}><span>${esc(m.t)}</span></a>`).join('')}</div>
<div class="lj-info">${it.publicado ? '' : '<span class="selo av">Rascunho · só você vê</span>'}<h1>${esc(it.titulo)}</h1><p class="mut">${esc(it.resumo || '')}</p>${tem3d(it.id) ? `<p class="lj-3d"><a class="bt bt-p" href="passeio.html?loja=${esc(it.id)}&v=12">Visualizar casa 3D</a> <a class="bt" href="passeio.html?loja=${esc(it.id)}&m=3d&v=12">Vista 360</a></p>` : ''}
<div class="lj-ficha">${ficha.map(([l, v]) => `<div><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>
<p class="mut peq">As imagens são prévias com marca d'água. Toque para ampliar e conferir cada parte da folha.</p>${compra}</div></section>
${it.descricao ? `<section class="cx"><h2>Sobre o projeto</h2><p class="lj-desc">${esc(it.descricao)}</p></section>` : ''}
${it.conteudo ? `<section class="cx"><h2>O que vem na folha</h2><p class="lj-desc">${esc(it.conteudo)}</p></section>` : ''}
${admBox}`;
  };
  let lojaVig = null;
  function lojaVigiar(id) {
    clearInterval(lojaVig); let n = 0;
    lojaVig = setInterval(async () => {
      if (lojaDaTela() !== id || ++n > 400) return clearInterval(lojaVig);
      if (!$('#pix')?.childElementCount && n % 3) return;
      if (await lojaCompra(id)) { clearInterval(lojaVig); aviso('Pagamento confirmado! Pode baixar o projeto.'); render(); }
    }, 5000);
  }
  async function lojaPagar(modo, btn) {
    const id = lojaDaTela(); if (!id) return;
    const u = await exigeConta('#/loja/' + id); if (!u) return aviso('Entre ou crie sua conta para comprar.');
    const txt = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
    try {
      const volta = location.origin + location.pathname + '#/loja/' + id;
      const { data, error } = await sb.functions.invoke('mp-projeto', { body: { loja: id, modo, volta } });
      if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui agora. Tente de novo.'); }
      if (data.pago) return render();
      if (data.url) { location.href = data.url; return; }
      $('#pix').innerHTML = `<div class="pix"><h2>Pix de ${brl(data.total)}</h2>${data.qr ? `<img alt="QR Code do Pix" src="data:image/png;base64,${data.qr}">` : ''}
<p class="mut peq">Abra o app do seu banco, escolha Pix copia e cola e cole o código. Vale por 30 minutos. A liberação é automática.</p>
<textarea readonly rows="3">${esc(data.codigo)}</textarea><button class="bt bt-w" data-copia>Copiar código Pix</button></div>`;
      lojaVigiar(id);
    } catch (x) { aviso(x.message); }
    finally { btn.disabled = false; btn.textContent = txt; }
  }
  // 25/12/2026 (Eng. Willian: arquivo do AutoCAD na hora para o engenheiro editar): o servidor (loja-dxf) gera o DXF da casa da fábrica para quem pagou
  async function lojaDxf(id, btn) {
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando…';
    try {
      const { data, error } = await sb.functions.invoke('loja-dxf', { body: { id } });
      if (error || !(data instanceof Blob) || !data.size) { let m = data?.error; try { m = m || (await error?.context?.json())?.error; } catch (_) { } throw new Error(m || 'Não consegui gerar agora. Tente de novo.'); }
      baixar(new Blob([data], { type: 'application/zip' }), 'PROJETO_' + id.toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_AUTOCAD.zip');
    } catch (x) { aviso(x.message || 'Não consegui baixar.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }
  async function lojaBaixar(id, btn) {
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Baixando…';
    try {
      const { data: it } = await sb.from('projetos_loja').select('titulo,arq_id').eq('id', id).maybeSingle();
      let b;
      if (!it?.arq_id) { // casa da fábrica: o servidor monta o PDF na hora para quem comprou (sem marca d'água)
        let data, error;
        for (let k = 0; k < 4; k++) { ({ data, error } = await sb.functions.invoke('loja-fabrica', { body: { acao: 'pdf', id } })); if (data instanceof Blob && data.type.indexOf('pdf') >= 0) break; if (error?.context?.status && error.context.status < 500) break; await new Promise(r => setTimeout(r, 1500 * (k + 1))); }
        if (!(data instanceof Blob) || data.type.indexOf('pdf') < 0) { let m = data?.error; try { m = m || (await error?.context?.json())?.error; } catch (_) { } throw new Error(m || 'Arquivo ainda não liberado. Se você acabou de pagar, espere um minuto e tente de novo.'); }
        b = data;
      } else {
        const { data: a } = await sb.from('projetos_arq').select('arquivo,chave').eq('id', it.arq_id).maybeSingle();
        if (!a?.arquivo) throw new Error('Arquivo ainda não liberado. Se você acabou de pagar, espere um minuto e tente de novo.');
        b = await abrirBin(a.arquivo, a.chave);
      }
      const nome = 'PROJETO_' + String(it.titulo || id).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().replace(/^_|_$/g, '').slice(0, 50) + '.pdf';
      baixar(new Blob([b], { type: 'application/pdf' }), nome);
    } catch (x) { aviso(x.message || 'Não consegui baixar.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'ljform') return; ev.preventDefault();
    const id = lojaDaTela(); if (!id) return;
    const g = k => (f.elements[k]?.value || '').trim();
    const v = num(g('preco')); const titulo = g('titulo').slice(0, 80);
    if (!titulo) return aviso('Escreva o nome do projeto.');
    if (f.elements.publicado.checked && !(v >= 1)) return aviso('Coloque o preço antes de publicar.');
    const b = f.querySelector('button.bt-p'); b.disabled = true;
    const { error } = await sb.from('projetos_loja').update({ titulo, resumo: g('resumo').slice(0, 160), preco_cents: v >= 1 ? Math.round(v * 100) : 0, publicado: f.elements.publicado.checked, atualizado_em: new Date().toISOString() }).eq('id', id);
    b.disabled = false;
    if (error) return aviso('Não consegui salvar: ' + error.message);
    aviso(f.elements.publicado.checked ? 'Salvo. Projeto na loja.' : 'Salvo. Fica só para você.'); render();
  });

  // ---------- painel do dono: pedidos para liberar e projetos da loja ----------
  rotas.admin = async aba => {
    const u = await exigeConta('#/admin'); if (!u) return null;
    if (!(await souAdm())) return '<div class="cx vazio"><h2>Só para o dono</h2><a class="bt" href="#/">Voltar</a></div>';
    const tabs = `<div class="adm-tabs"><a href="#/admin" class="${aba === 'loja' || aba === 'pdfs' || aba === 'central' ? '' : 'on'}">Pedidos</a><a href="#/admin/loja" class="${aba === 'loja' ? 'on' : ''}">Projetos da loja</a><a href="#/admin/pdfs" class="${aba === 'pdfs' ? 'on' : ''}">Meus PDFs</a><a href="#/admin/central" class="${aba === 'central' ? 'on' : ''}">Central</a></div>`;
    if (aba === 'central') { _pos.push(centralIni); return `<div class="form-top"><h1>Painel do dono</h1></div>${tabs}<div id="central"><p class="lei-load">Abrindo a central<span class="pts"><i></i><i></i><i></i></span></p></div>`; }
    if (aba === 'pdfs') {
      let rows = []; try { const { data } = await sb.from('projetos_arq').select('id,nome,descricao,atualizado_em').order('atualizado_em', { ascending: false }); rows = data || []; } catch { rows = []; }
      return `<div class="form-top"><h1>Painel do dono</h1></div>${tabs}<p class="mut peq">Projetos em PDF guardados no site. Só você vê.</p><div class="lista">${rows.map(r => `<button class="cx" data-pdfarq="${esc(r.id)}" style="text-align:left;width:100%"><div><b>${esc(r.nome)}</b><div class="mut peq">${esc(r.descricao || '')}</div></div><span class="selo az">Abrir PDF</span></button>`).join('') || '<div class="cx vazio"><p class="mut">Nenhum PDF ainda.</p></div>'}</div>`;
    }
    if (aba === 'loja') {
      const its = await lojaItens();
      return `<div class="form-top"><h1>Painel do dono</h1></div>${tabs}<div class="lista">${its.map(it => `<a class="cx" href="#/loja/${esc(it.id)}"><div><b>${esc(it.titulo)}</b><div class="mut peq">${it.preco_cents ? brl(it.preco_cents) : 'Sem preço'} · ${esc(fichaTxt(it))}</div></div><span class="selo ${it.publicado ? 'ok' : 'av'}">${it.publicado ? 'Na loja' : 'Rascunho'}</span></a>`).join('') || '<div class="cx vazio"><p class="mut">Nenhum projeto.</p></div>'}</div>`;
    }
    const [{ data }, vis] = await Promise.all([
      sb.from('projetos_pedidos').select('id,status,pago_em,criado_em,dados,liberado_em,revisao').eq('publico', true).order('criado_em', { ascending: false }).limit(80),
      sb.rpc('visitas_resumo').then(r => r.data, () => null)]);
    // situação de cada pedido, na ordem do trabalho do dono
    const EST = { rev: ['Conferir', 'er', 'A conferência automática segurou: abra para ver o que falta'], med: ['Gerando projeto', 'av', 'Abra para gerar o projeto'], ok: ['Conferir e dar OK', 'er', 'Projeto pronto, só falta o seu OK'], env: ['Com o cliente', 'az', 'Cliente já vê e pode comprar'], pago: ['Pago', 'ok', 'Cliente já baixou ou pode baixar'], prev: ['Prévia pronta', 'ok', 'Prévia feita pelo engenheiro'] };
    const est = p => p.pago_em ? 'pago' : p.status === 'pronto' ? 'prev' : emRev(p) ? 'rev' : p.dados?.leitura_ok ? 'env' : 'med';
    const ps = (data || []).map(p => ({ ...p, k: est(p) })), ord = { rev: 0, ok: 0, med: 1, env: 2, prev: 3, pago: 4 };
    ps.sort((a, b) => ord[a.k] - ord[b.k] || b.criado_em.localeCompare(a.criado_em));
    const n = k => ps.filter(p => p.k === k).length, faz = n('med');
    const num = (n('rev') ? ['rev', 'med', 'env', 'pago'] : ['med', 'env', 'pago']).map(k => `<div class="an an-${EST[k][1]}"><b>${n(k)}</b><span>${EST[k][0]}</span></div>`).join('');
    // WhatsApp do cliente (o que ele preencheu nos dados do lote): o dono chama direto, ex. quem viu a prévia e não pagou
    const dias = p => Math.floor((Date.now() - new Date(p.criado_em)) / 864e5);
    const zapCli = p => { const d = p.dados || {}, nome = String(d.proprietario || '').trim().split(/\s+/)[0] || '';
      const oi = `Olá${nome ? ' ' + nome : ''}! Aqui é o Eng. Willian, da WF Engenharia.`;
      return p.pago_em ? `${oi} Sobre o seu projeto (pedido ${numPed(p.id)}): ` : `${oi} Vi que você gerou a prévia do seu projeto no site (pedido ${numPed(p.id)}). Ficou alguma dúvida? Posso te ajudar a fechar o projeto.`; };
    const card = p => { const d = p.dados || {}, [t, k, x] = EST[p.k], dd = dias(p);
      const parado = !p.pago_em && p.k === 'env' && dd >= 7 ? `<span class="pc-par">Viu a prévia e não pagou há ${dd} dias</span>` : '';
      const fone = d.whatsapp ? `<span class="pc-fone">${IZ}${esc(fmtZap(d.whatsapp))}</span>` : '';
      const zap = d.whatsapp ? `<a class="bt bt-z pc-zap" target="_blank" rel="noopener" aria-label="Chamar ${esc(d.proprietario || 'o cliente')} no WhatsApp" href="${esc(zapUrl(d.whatsapp, zapCli(p)))}">${IZ}</a>` : '';
      return `<div class="pc-w"><a class="pc pc-${k}" href="#/p/${p.id}"><div class="pc-l"><b>${esc(d.proprietario || 'Pedido ' + numPed(p.id))}</b><span class="mut peq">Pedido ${numPed(p.id)} · ${new Date(p.criado_em).toLocaleDateString('pt-BR')}${dd ? ` (há ${dd} ${dd === 1 ? 'dia' : 'dias'})` : ' (hoje)'}${d.lote_txt ? ' · ' + esc(d.lote_txt) : ''}</span>${fone}<span class="pc-x">${x}</span>${parado}</div><span class="selo ${k}">${t}</span></a>${zap}</div>`; };
    const visBox = vis ? `<div class="adm-vis"><b>Visitas ao site</b><div class="vis-n"><div><b>${vis.hoje}</b><span>hoje</span></div><div><b>${vis.d7}</b><span>7 dias</span></div><div><b>${vis.d30}</b><span>30 dias</span></div><div><b>${vis.total}</b><span>total</span></div></div><span class="mut peq">Pessoas diferentes por dia, sem contar você${vis.desde ? ' · contando desde ' + new Date(vis.desde + 'T12:00').toLocaleDateString('pt-BR') : ''}.</span></div>` : '';
    return `<div class="form-top"><h1>Painel do dono</h1></div>${tabs}
${visBox}<div class="adm-num">${num}</div>
<p class="adm-faz">${faz ? `${faz} ${faz === 1 ? 'pedido precisa' : 'pedidos precisam'} de você. Abra, confira o projeto e toque em OK. O cliente só vê depois do OK.` : 'Nenhum pedido esperando você.'}</p>
<div class="pcs">${ps.map(card).join('') || '<div class="cx vazio"><p class="mut">Nenhum pedido ainda.</p></div>'}</div>`;
  };


  // ---------- 21/12/2026 (Eng. Willian: "faz tipo uma central organizada e os departamentos tudo ligado e funcionando,
  // seja inteligente, crie o cérebro"): Central do dono. Cada pedido passa pelos departamentos do gerador (cérebro no
  // servidor, projeto-gera { central: true }); os erros do site vêm da tabela erros_site; os conferidores de antes de
  // publicar (testes fixos, validador, robô cliente e auditoria do DWG) vêm de conf/status.json.
  const COR = { verde: '#2e7d32', amarelo: '#b7791f', vermelho: '#c62828' }, BOLA = s => `<i class="cd-b" style="background:${COR[s] || '#888'}"></i>`;
  async function centralIni() {
    const box = $('#central'); if (!box) return;
    const [peds, errs, conf] = await Promise.all([
      sb.from('projetos_pedidos').select('id,status,pago_em,criado_em,dados').eq('publico', true).order('criado_em', { ascending: false }).limit(20).then(r => r.data || [], () => []),
      sb.from('erros_site').select('criado_em,origem,msg,onde,pagina').order('criado_em', { ascending: false }).limit(40).then(r => r.error ? null : r.data || [], () => null),
      fetch('conf/status.json?t=' + Date.now()).then(r => r.ok ? r.json() : null, () => null)]);
    const comLeitura = peds.filter(p => p.dados?.leitura_ok);
    const res = []; for (const p of comLeitura) { try { const { data } = await sb.functions.invoke('projeto-gera', { body: { pedido: p.id, central: true } }); res.push({ p, c: data?.central || null }); } catch { res.push({ p, c: null }); } }
    // departamentos: o pior status de cada um nos pedidos
    const ordem = ['leitura', 'normas', 'acesso', 'portas', 'humanizada', 'fachada', '3d', 'dwg'], peso = { verde: 0, amarelo: 1, vermelho: 2 }, dep = {};
    res.forEach(({ p, c }) => (c?.departamentos || []).forEach(x => { const o = dep[x.id] = dep[x.id] || { nome: x.nome, n: { verde: 0, amarelo: 0, vermelho: 0 }, pior: 'verde' }; o.n[x.status]++; if (peso[x.status] > peso[o.pior]) o.pior = x.status; }));
    const nErr = errs ? errs.filter(e => Date.now() - new Date(e.criado_em) < 7 * 864e5).length : null;
    const site = errs === null ? ['amarelo', 'O registro de erros ainda não está ligado.'] : nErr ? ['vermelho', `${nErr} erro${nErr > 1 ? 's' : ''} no site nos últimos 7 dias.`] : ['verde', 'Nenhum erro no site nos últimos 7 dias.'];
    const cf = conf ? (conf.falhas ? ['vermelho', `${conf.falhas} conferidor${conf.falhas > 1 ? 'es' : ''} falhou na última publicação.`] : ['verde', `Última publicação passou em tudo (${esc(conf.data || '')}).`]) : ['amarelo', 'Sem resultado dos conferidores ainda.'];
    const cartao = (st, nome, txt) => `<div class="cd-dep cd-${st}">${BOLA(st)}<div><b>${esc(nome)}</b><span>${txt}</span></div></div>`;
    const deps = ordem.filter(k => dep[k]).map(k => { const o = dep[k]; return cartao(o.pior, o.nome, `${o.n.verde} verde · ${o.n.amarelo} amarelo · ${o.n.vermelho} vermelho`); }).join('')
      + cartao(site[0], 'Site (erros em tempo real)', esc(site[1])) + cartao(cf[0], 'Conferidores de antes de publicar', esc(cf[1]));
    const ped = ({ p, c }) => { const d = p.dados || {}; if (!c) return `<div class="cd-ped"><b>${esc(d.proprietario || 'Pedido ' + numPed(p.id))}</b><span class="mut peq">Não consegui conferir agora.</span></div>`;
      const lib = c.decisao === 'liberar', piores = (c.departamentos || []).filter(x => x.status !== 'verde');
      return `<details class="cd-ped"><summary>${BOLA(lib ? (piores.some(x => x.status === 'vermelho') ? 'amarelo' : 'verde') : 'vermelho')}<b>${esc(d.proprietario || 'Pedido ' + numPed(p.id))}</b><span class="mut peq">${lib ? 'Liberado' : 'Em conferência'} · ${esc(c.porque)}</span></summary>
<div class="cd-lista">${(c.departamentos || []).map(x => `<div>${BOLA(x.status)}<b>${esc(x.nome)}</b><ul>${x.achados.map(a => `<li>${esc(a.texto)}</li>`).join('')}</ul></div>`).join('')}
<p class="mut peq">Otimizador: testou ${c.otimizador?.testadas || 1} ${c.otimizador?.testadas === 1 ? 'arranjo' : 'arranjos'} e ficou com ${esc(c.otimizador?.escolhida || 'o rascunho')}.</p><a class="bt bt-sm" href="#/p/${p.id}">Abrir o pedido</a></div></details>`; };
    const erroLista = errs && errs.length ? `<details class="cd-ped"><summary><b>Últimos erros do site</b></summary><div class="cd-lista">${errs.slice(0, 20).map(e => `<div><b>${new Date(e.criado_em).toLocaleString('pt-BR')}</b> ${esc(e.origem)} · ${esc(e.pagina || '')}<br><span class="mut peq">${esc(e.msg)}${e.onde ? ' (' + esc(e.onde) + ')' : ''}</span></div>`).join('')}</div></details>` : '';
    box.innerHTML = `<style>.cd-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:10px 0 16px}.cd-dep{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:var(--cx,#fff);border:1px solid #0001}.cd-dep span{display:block;font-size:.82rem;opacity:.75}.cd-b{display:inline-block;width:12px;height:12px;border-radius:50%;flex:none;margin:4px 8px 0 0}.cd-ped{padding:10px 12px;border-radius:12px;border:1px solid #0001;margin:8px 0;background:var(--cx,#fff)}.cd-ped summary{cursor:pointer;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}.cd-ped summary span{flex-basis:100%}.cd-lista>div{margin:8px 0}.cd-lista ul{margin:4px 0 0 20px;padding:0;font-size:.88rem}</style>
<p class="mut peq">Cada pedido passa pelos departamentos. O cérebro junta tudo, decide se libera ou segura para você conferir e explica o porquê.</p>
<h2 style="margin:12px 0 0">Departamentos</h2><div class="cd-g">${deps}</div>
<h2 style="margin:12px 0 0">Pedidos (${res.length} com projeto)</h2>${res.map(ped).join('') || '<p class="mut">Nenhum pedido com projeto ainda.</p>'}${erroLista}`;
  }

  // ---------- formulário: cadastro no cabeçalho (estilo Medição de Obra) ----------
  let FOTOS = [];
  const CAD_KEY = 'paCadastro', CPF_KEY = 'paCadCpf', OBS_KEY = 'paObs';
  const CAMPOS = ['nome', 'cpf', 'zap', 'terreno', 'cidade', 'rua', 'numero', 'quadra', 'lote', 'bairro', 'conf_fundo', 'conf_esq', 'conf_dir'];
  const campo = (rot, nome, extra = '') => `<label class="campo"><span>${rot}</span><input name="${nome}" ${extra}></label>`;
  function lerCad() {
    let o = {}; try { o = JSON.parse(localStorage.getItem(CAD_KEY) || '{}') || {}; } catch { }
    try { o.cpf = sessionStorage.getItem(CPF_KEY) || ''; } catch { }
    // 23/12/2026 (Eng. Willian: "como a pessoa não marcou Rio Verde lá nos questionários, você não podia ter mudado o projeto"): a cidade não vem
    // preenchida sozinha; a que ficou salva antes desta mudança pode ter sido o preenchimento automático, então só vale a que a pessoa digitou
    if (!o.cidade_v2) o.cidade = '';
    return o;
  }
  function gravarCad(o) {
    const { cpf, ...resto } = o; // CPF só nesta aba, não fica salvo no aparelho
    resto.cidade_v2 = 1; try { localStorage.setItem(CAD_KEY, JSON.stringify(resto)); sessionStorage.setItem(CPF_KEY, cpf || ''); } catch { }
  }
  // terreno escrito do jeito da pessoa: "9x30", "12,5 x 30", "frente 10 fundo 12 lados 30 e 32"
  function lerTerreno(txt) {
    const t = String(txt || '').toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
    const n = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    const pega = re => { const m = t.match(re); return m ? +m[1] : NaN; };
    let fr = pega(/frente\D{0,12}?(\d+(?:\.\d+)?)/), fu = pega(/fundo\D{0,12}?(\d+(?:\.\d+)?)/), e = pega(/esquerd\D{0,12}?(\d+(?:\.\d+)?)/), d = pega(/direit\D{0,12}?(\d+(?:\.\d+)?)/);
    const ls = t.match(/lados?\D{0,12}?(\d+(?:\.\d+)?)(?:\D{1,6}(\d+(?:\.\d+)?))?/);
    if (ls) { if (!isFinite(e)) e = +ls[1]; if (!isFinite(d)) d = +(ls[2] || ls[1]); }
    if (!isFinite(fr)) {
      if (n.length === 2) { fr = n[0]; e = n[1]; }
      else if (n.length === 4) { [fr, fu, e, d] = n; }
    }
    if (!isFinite(fu)) fu = fr; if (!isFinite(d)) d = e; if (!isFinite(e)) e = d;
    if (!(fr >= 3 && fr <= 200 && e >= 5 && e <= 400 && fu >= 3 && fu <= 200 && d >= 5 && d <= 400)) return null;
    return { fr, fu, e, d, area: ((fr + fu) / 2) * ((e + d) / 2) };
  }
  const endTxt = o => [o.rua, o.numero ? 'nº ' + o.numero : '', o.quadra ? 'Qd ' + o.quadra : '', o.lote ? 'Lt ' + o.lote : '', o.bairro].filter(Boolean).join(', ');
  const mt = n => Number.isInteger(n) ? String(n) : br(n);
  const terTxt = L => L ? `${mt(L.fr)} x ${mt(L.e)} m · ${br(L.area, 0)} m²` : '';
  function faltaCad(o) {
    const nome = String(o.nome || '').trim().replace(/\s+/g, ' ');
    if (nome.length < 5 || nome.split(' ').length < 2) return ['nome', 'Digite o nome completo do proprietário.'];
    if (!cpfOk(o.cpf)) return ['cpf', 'CPF inválido. Confira os números.'];
    if (!normZap(o.zap)) return ['zap', 'WhatsApp inválido. Use DDD + número.'];
    if (!String(o.terreno || '').trim()) return ['terreno', 'Escreva a medida do terreno. Ex.: 9x30'];
    if (!/\d/.test(o.terreno)) return ['terreno', 'Escreva a medida do terreno em metros. Ex.: 9x30'];
    for (const [k, r] of [['rua', 'a rua'], ['quadra', 'a quadra'], ['lote', 'o número do lote']]) if (!String(o[k] || '').trim()) return [k, 'Digite ' + r + '.'];
    return null;
  }
  const ICASA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3.5 21 11M5 9.5V20h14V9.5M10 20v-5.5h4V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ILAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  const ITER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM4 9h3M4 14h3M9 4v3M14 4v3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>';
  const IPIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="9.5" r="2.4" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>';
  const IFONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3h3l1.6 4.2-2 1.4a11 11 0 0 0 6.2 6.2l1.4-2L21 14.4v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6 2.6 2.6 0 0 1 6.6 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  function cabCad() {
    const o = lerCad(), v = k => `value="${esc(o[k] || '')}"`;
    return `<header class="cad cad-form"><div class="cad-in"><span class="cad-logo">${ICASA}</span><div class="cad-tx"><b>Seus dados</b><small>Preencha aqui mesmo.</small></div></div>
<form id="cadform" novalidate autocomplete="on">
${campo('Nome completo', 'nome', 'autocomplete="name" placeholder="Como vai no carimbo" ' + v('nome'))}
<div class="g2 q">${campo('CPF', 'cpf', 'inputmode="numeric" placeholder="000.000.000-00" maxlength="14" ' + v('cpf'))}${campo('WhatsApp', 'zap', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="(64) 99999-1234" ' + v('zap'))}</div>
<div class="g2 q">${campo('Tamanho do terreno', 'terreno', 'placeholder="Ex.: 10x30" autocomplete="off" ' + v('terreno'))}${campo('Cidade', 'cidade', 'placeholder="Digite a cidade (ex.: Rio Verde - GO)" ' + v('cidade'))}</div>
<div class="g21">${campo('Rua', 'rua', 'placeholder="Rua, avenida…" ' + v('rua'))}${campo('Nº', 'numero', 'inputmode="numeric" placeholder="se tiver" ' + v('numero'))}</div>
<div class="g3">${campo('Quadra', 'quadra', 'placeholder="Qd" ' + v('quadra'))}${campo('Lote', 'lote', 'placeholder="Lt" ' + v('lote'))}${campo('Bairro', 'bairro', 'placeholder="opcional" ' + v('bairro'))}</div>
</form></header>`;
  }
  const IREG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7zM14 3v5h5M10 12h6M10 16h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  function normaBox(L, tit) {
    const { r, av } = regras(L), lado = L.e || (L.fr ? L.area / L.fr : 0);
    const lote = L.fr && lado ? `${mt(L.fr)} x ${mt(+lado.toFixed(2))} m = ${br(L.area)} m²` : `${br(L.area)} m²`;
    return `<section class="cx norma"><div class="nm-top"><span class="nm-ic">${IREG}</span><div><h3>${tit || 'Regras de Rio Verde para o seu lote'}</h3><p>O projeto já sai assim. O engenheiro confere tudo.</p></div></div>
<p class="nm-lote"><span>Seu lote</span><b>${lote}</b></p>
<ul class="nm-lst">${r.map(([l, v, d]) => `<li><div class="nm-v"><small>${esc(l)}</small><b>${esc(v)}</b></div><p>${esc(d)}</p></li>`).join('')}</ul>${av.map(x => `<p class="alerta">${esc(x)}</p>`).join('')}</section>`;
  }
  function normaHtml() {
    const L = lerTerreno(lerCad().terreno); return L ? normaBox(L) : '';
  }
  function telaCad() { const c = $('#cadbox'); if (c && !c.firstChild) c.innerHTML = cabCad(); const n = $('#normabox'); if (n) n.innerHTML = normaHtml(); }
  function abrirCad(foco) {
    const o = lerCad();
    const v = k => `value="${esc(o[k] || '')}"`;
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'cadsheet';
    sh.innerHTML = `<form class="sh" id="cadform" novalidate autocomplete="on"><div class="sh-top"><h2>Seus dados</h2><button type="button" class="sh-x" data-fecha aria-label="Fechar">×</button></div>
${campo('Nome completo', 'nome', 'autocomplete="name" placeholder="Como vai no carimbo" ' + v('nome'))}
<div class="g2 q">${campo('CPF', 'cpf', 'inputmode="numeric" placeholder="000.000.000-00" maxlength="14" ' + v('cpf'))}${campo('WhatsApp', 'zap', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="(64) 99999-1234" ' + v('zap'))}</div>
<label class="campo"><span>Terreno (em metros)</span><input name="terreno" placeholder="Ex.: 9x30" autocomplete="off" ${v('terreno')}><small class="dica">Frente x lado. Se o seu é diferente, escreva do seu jeito.</small></label>
${campo('Cidade', 'cidade', v('cidade'))}
<div class="g21">${campo('Rua', 'rua', 'placeholder="Rua, avenida…" ' + v('rua'))}${campo('Nº', 'numero', 'inputmode="numeric" placeholder="se tiver" ' + v('numero'))}</div>
<div class="g3">${campo('Quadra', 'quadra', 'placeholder="Qd" ' + v('quadra'))}${campo('Lote', 'lote', 'placeholder="Lt" ' + v('lote'))}${campo('Bairro', 'bairro', 'placeholder="opcional" ' + v('bairro'))}</div>
<p class="sh-sub">Vizinhos, olhando da rua para o lote (opcional)</p>
<div class="g3">${campo('Fundo', 'conf_fundo', 'placeholder="Ex.: Lote 08" ' + v('conf_fundo'))}${campo('Esquerdo', 'conf_esq', 'placeholder="Ex.: Lote 04" ' + v('conf_esq'))}${campo('Direito', 'conf_dir', 'placeholder="Ex.: Lote 06" ' + v('conf_dir'))}</div>
<p class="mut peq" style="margin:2px 0 12px">Só você e o engenheiro veem. O CPF vai no carimbo, que a prefeitura exige.</p>
<button class="bt bt-p bt-w">Salvar</button></form>`;
    document.body.appendChild(sh); document.body.classList.add('trava');
    sh.addEventListener('click', e => { if (e.target === sh || e.target.closest('[data-fecha]')) fecharCad(); });
    const el = sh.querySelector(`[name="${foco || 'nome'}"]`); if (el && !el.value) setTimeout(() => el.focus(), 60);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#cadsheet')) fecharCad(); });
  function fecharCad() { $('#cadsheet')?.remove(); document.body.classList.remove('trava'); }
  rotas.novo = async () => {
    const u = await eu(); let obs = ''; try { obs = sessionStorage.getItem(OBS_KEY) || ''; } catch { }
    _pos.push(() => { telaCad(); fotosTela(); });
    return `<div id="cadbox"></div><div id="normabox"></div>
<form id="paform" novalidate autocomplete="on">
<section class="cx"><h2>Foto do rascunho</h2><p class="mut peq" style="margin:0 0 10px">Faça o rascunho da casa, tire uma foto e envie. Veja o modelo:</p>
<div class="mini-mod"><a href="img/rascunho-10x25.jpg?v=2" data-zoom><img src="img/rascunho-10x25-p.jpg?v=2" alt="">Modelo com medidas</a><a href="img/rascunho-simples.jpg?v=1" data-zoom><img src="img/rascunho-simples-p.jpg?v=1" alt="">Modelo simples</a></div>
<p class="nome-com"><b>Escreva o nome de cada cômodo</b> no rascunho (ex.: sala, cozinha, banheiro, quarto).</p>
<label class="drop">${ICAM}Tirar foto ou escolher da galeria<small>Até 4 fotos</small><input type="file" name="fotos" accept="image/*" multiple></label>
<div class="fotos" id="fotos"></div>
<small class="dica-med">Se faltar alguma medida, usamos as mais comuns, sempre dentro do lote.</small>
<label class="campo"><span>Algum pedido a mais?</span><textarea name="obs" rows="2" maxlength="400" placeholder="Opcional. Ex.: área gourmet no fundo">${esc(obs)}</textarea></label>
${u ? `<p class="mut peq">Conta: <b>${esc(u.email)}</b></p>` : `<div class="conta"><p><b>Primeira vez aqui?</b> Coloque seu e-mail e <b>crie uma senha agora</b>. A conta é criada na hora, junto com o pedido. Já tem conta? Use o e-mail e a senha de sempre.</p>
<div class="g2 q">${campo('Seu e-mail', 'email', 'type="email" autocomplete="email" inputmode="email" placeholder="voce@email.com"')}${campo('Crie uma senha (ou a sua senha)', 'senha', 'type="password" autocomplete="new-password" placeholder="mínimo 6 letras ou números"')}</div><p class="aut-lks peq"><a href="#/esqueci" data-esq>Esqueci a senha</a></p></div>`}
<button class="bt bt-p bt-w" id="enviar">Gerar meu projeto</button><p class="env-av" id="envav" hidden>Não feche esta página. O projeto aparece aqui em cerca de 1 minuto.</p>
<p class="sim-nao">Depois é só aguardar: quando o projeto ficar pronto, você vê aqui. Gostou? Compra. Quer mudar algum detalhe? Fala com o engenheiro. Você não paga nada agora.</p></section>
</form>`;
  };

  document.addEventListener('input', ev => {
    const t = ev.target, f = t.form; if (!f || (f.id !== 'paform' && f.id !== 'cadform')) return;
    t.closest('.campo')?.classList.remove('erro');
    if (t.name === 'cpf') t.value = cpfFmt(t.value);
    if (t.name === 'zap') t.value = zapFmt(t.value);
    if (t.name === 'obs') { try { sessionStorage.setItem(OBS_KEY, t.value); } catch { } }
    if (f.id === 'cadform' && !$('#cadsheet')) { const o = { ...lerCad() }; CAMPOS.forEach(k => { if (f.elements[k]) o[k] = (f.elements[k].value || '').trim(); }); gravarCad(o); clearTimeout(f._t); f._t = setTimeout(() => { const nb = $('#normabox'); if (nb) nb.innerHTML = normaHtml(); }, 400); }
  });
  async function comprimir(file) {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui abrir a foto.')); i.src = URL.createObjectURL(file); });
    let lado = 1600, q = 0.8, out = '';
    for (let k = 0; k < 6; k++) {
      const s = Math.min(1, lado / Math.max(img.width, img.height)); const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      out = cv.toDataURL('image/jpeg', q); if (out.length < 1400000) break; lado *= 0.8; q -= 0.06;
    }
    URL.revokeObjectURL(img.src); return out;
  }
  function fotosTela() { const box = $('#fotos'); if (box) box.innerHTML = FOTOS.map((d, i) => `<div class="foto"><img src="${d}" alt="Foto ${i + 1} do rascunho"><button type="button" data-tira="${i}" aria-label="Tirar foto ${i + 1}">×</button></div>`).join(''); }
  document.addEventListener('change', async ev => {
    const t = ev.target; if (!t.form || t.form.id !== 'paform' || t.name !== 'fotos') return;
    const fs = [...(t.files || [])].slice(0, 4 - FOTOS.length); t.value = '';
    if (!fs.length && FOTOS.length >= 4) return aviso('Já tem 4 fotos.');
    for (const f of fs) { try { FOTOS.push(await comprimir(f)); } catch (x) { aviso(x.message); } }
    fotosTela(); if (fs.length) aviso('Confira: o nome de cada cômodo está escrito no rascunho? Ex.: sala, cozinha, banheiro.');
  });

  let enviando = false;
  document.addEventListener('submit', async ev => {
    const f = ev.target;
    if (f.id === 'cadform') {
      ev.preventDefault();
      const o = { ...lerCad() }; CAMPOS.forEach(k => { if (f.elements[k]) o[k] = (f.elements[k].value || '').trim(); }); o.nome = o.nome.replace(/\s+/g, ' ');
      gravarCad(o); telaCad();
      const falta = faltaCad(o);
      if (falta) { const el = f.elements[falta[0]]; el?.closest('.campo')?.classList.add('erro'); el?.focus(); return aviso(falta[1]); }
      if ($('#cadsheet')) fecharCad(); return aviso('Dados salvos.');
    }
    if (f.id !== 'paform') return; ev.preventDefault(); if (enviando) return;
    const o = lerCad(), falta = faltaCad(o);
    if (falta) { aviso(falta[1]); const el = $('#cadform')?.elements[falta[0]]; if (el) { el.closest('.campo')?.classList.add('erro'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el.focus(), 350); } else abrirCad(falta[0]); return; }
    if (!FOTOS.length) return aviso('Mande a foto do rascunho da casa.');
    const g = k => (f.elements[k]?.value || '').trim();
    const btn = $('#enviar'); enviando = true; btn.disabled = true; carregando(btn, 'Aguarde, enviando'); const envav = $('#envav'); if (envav) envav.hidden = false;
    try {
      let u = await eu();
      if (!u) {
        const email = g('email').toLowerCase(), senha = f.elements.senha?.value || '';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { f.elements.email.closest('.campo').classList.add('erro'); throw new Error('Digite um e-mail válido.'); }
        if (senha.length < 6) { f.elements.senha.closest('.campo').classList.add('erro'); throw new Error('A senha precisa ter pelo menos 6 letras ou números.'); }
        u = await entrar(email, senha);
      }
      const L = lerTerreno(o.terreno), nome = o.nome, cidade = String(o.cidade || '').trim(), cidadeDig = !!cidade; // 23/12/2026: sem cidade digitada o projeto segue o desenho, sem regra de Rio Verde
      const med = L ? { testada: L.fr, fundo: L.fu, lado_esq: L.e, lado_dir: L.d, area_lote: +L.area.toFixed(2) } : {};
      const dados = { origem: 'site-projeto', lote_txt: o.terreno.slice(0, 120), ...med,
        conf_fundo: o.conf_fundo, conf_esq: o.conf_esq, conf_dir: o.conf_dir,
        proprietario: nome, cpf: dig(o.cpf), whatsapp: normZap(o.zap), cidade_uf: cidade, cidade_digitada: cidadeDig, rua: o.rua, numero: o.numero, quadra: o.quadra, lote: o.lote, bairro: o.bairro,
        calcada: 2.5, tipo: 'terrea', obs_cliente: g('obs').slice(0, 400) };
      const titulo = `${nome} · Qd ${o.quadra} Lt ${o.lote}`.slice(0, 120);
      const { data, error } = await sb.from('projetos_pedidos').insert({ uid: u.id, publico: true, status: 'enviado', titulo, cidade: cidade.replace(/\s*-\s*GO$/i, '').slice(0, 60) || 'Não informada', dados }).select('id').single();
      if (error) throw new Error(/limite|5 pedidos|check|policy/i.test(error.message) ? 'Você já enviou muitos pedidos hoje. Tente amanhã ou fale com o engenheiro.' : error.message);
      for (let i = 0; i < FOTOS.length; i++) { const r = await sb.from('projetos_fotos').insert({ pedido_id: data.id, nome: `rascunho-${i + 1}.jpg`, img: FOTOS[i] }); if (r.error) throw r.error; }
      FOTOS = []; try { sessionStorage.removeItem(OBS_KEY); } catch { }
      carregando(btn, 'Aguarde, gerando o projeto'); await gerarProjeto(data.id, dados);
      aviso('Rascunho enviado!'); location.hash = '#/p/' + data.id;
    } catch (x) { aviso(x.message || 'Não consegui enviar. Tente de novo.'); btn.disabled = false; btn.classList.remove('bt-load'); btn.textContent = 'Gerar meu projeto'; if ($('#envav')) $('#envav').hidden = true; }
    finally { enviando = false; }
  });

  function carregando(btn, txt) { btn.classList.add('bt-load'); btn.innerHTML = esc(txt) + '<span class="pts"><i></i><i></i><i></i></span>'; }

  // ---------- conta ----------
  async function entrar(email, senha) {
    let r = await sb.auth.signInWithPassword({ email, password: senha });
    if (!r.error) return r.data.user;
    const s = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin + location.pathname } });
    if (s.error) {
      if (/registered|exists/i.test(s.error.message)) throw new Error('Esse e-mail já tem conta e a senha não confere. Use "Esqueci a senha" em Entrar.');
      if (/rate limit/i.test(s.error.message)) throw new Error('Muitos cadastros agora. Tente de novo em alguns minutos.');
      throw new Error('Não consegui criar a conta: ' + s.error.message);
    }
    if (s.data.session) return s.data.user;
    if (s.data.user && !s.data.user.identities?.length) throw new Error('Esse e-mail já tem conta e a senha não confere. Use "Esqueci a senha" em Entrar.');
    r = await sb.auth.signInWithPassword({ email, password: senha });
    if (r.error) throw new Error('Conta criada! Confirme pelo link que mandamos no seu e-mail e depois toque em Enviar de novo.');
    return r.data.user;
  }
  let _voltar = '#/meus';
  const abasAut = a => `<div class="adm-tabs aut-tabs"><a href="#/entrar" class="${a === 'entrar' ? 'on' : ''}">Entrar</a><a href="#/criar" class="${a === 'criar' ? 'on' : ''}">Criar conta</a></div>`;
  rotas.entrar = async () => {
    const u = await eu();
    if (u) {
      const adm = await souAdm();
      const dono = adm ? `<section class="cx dono"><h2>Modo dono</h2><p class="mut peq" style="margin:0 0 12px">Só você vê. Aqui chegam os pedidos dos clientes.</p><div class="conta-bts"><a class="bt bt-p bt-w" href="#/admin">Pedidos de projeto</a><a class="bt bt-w" href="#/admin/loja">Projetos da loja</a></div></section>` : '';
      return `<div class="auth"><section class="cx"><h2>Minha conta</h2><p class="mut" style="margin:0 0 14px">${esc(u.email)}</p><div class="conta-bts"><a class="bt ${adm ? '' : 'bt-p '}bt-w" href="#/meus">Meus projetos</a><a class="bt bt-w" href="#/senha">Trocar a senha</a><button class="bt bt-w" data-sair>Sair</button></div></section>${dono}</div>`;
    }
    return `<div class="auth">${abasAut('entrar')}<form class="cx" id="faut" novalidate><h2>Entrar</h2><p class="mut peq" style="margin:0 0 12px">Já tem conta? Coloque o e-mail e a senha que você criou.</p>
${campo('Seu e-mail', 'email', 'type="email" autocomplete="email" inputmode="email" required')}${campo('Sua senha', 'senha', 'type="password" autocomplete="current-password" required')}
<p class="aut-esq"><a href="#/esqueci" data-esq>Esqueci a senha</a></p>
<button class="bt bt-p bt-w">Entrar</button><p class="aut-novo">Primeira vez aqui? <a href="#/criar"><b>Criar minha conta</b></a></p></form></div>`;
  };
  rotas.criar = async () => {
    if (await eu()) { location.hash = '#/entrar'; return null; }
    return `<div class="auth">${abasAut('criar')}<form class="cx" id="fcriar" novalidate><h2>Criar conta</h2><p class="mut peq" style="margin:0 0 12px">É grátis. Coloque seu e-mail e <b>crie uma senha agora</b>, do jeito que quiser (mínimo 6 letras ou números). É com ela que você entra depois.</p>
${campo('Seu e-mail', 'email', 'type="email" autocomplete="email" inputmode="email" required')}${campo('Crie uma senha', 'senha', 'type="password" autocomplete="new-password" required placeholder="mínimo 6 letras ou números"')}${campo('Repita a senha que você criou', 'senha2', 'type="password" autocomplete="new-password" required')}
<button class="bt bt-p bt-w">Criar minha conta</button><p class="aut-lks"><a href="#/entrar">Já tenho conta, quero entrar</a></p></form></div>`;
  };
  // 25/12/2026 (Eng. Willian): o "Esqueci a senha" leva o e-mail que a pessoa já digitou
  let _emailEsq = '';
  document.addEventListener('click', e => { const a = e.target.closest('[data-esq]'); if (!a) return; const f = a.closest('form') || document; _emailEsq = (f.querySelector('input[name=email]')?.value || '').trim(); });
  rotas.esqueci = async () => `<div class="auth"><form class="cx" id="fesq" novalidate><h2>Esqueci a senha</h2><p class="mut peq" style="margin:0 0 12px">Digite o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
${campo('Seu e-mail', 'email', `type="email" autocomplete="email" inputmode="email" required value="${esc(_emailEsq)}"`)}<button class="bt bt-p bt-w">Mandar o link para o meu e-mail</button><p class="aut-lks"><a href="#/entrar">Voltar para Entrar</a></p></form></div>`;
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (!['faut', 'fnova', 'fcriar', 'fesq'].includes(f.id)) return; ev.preventDefault();
    const b = f.querySelector('button.bt'); b.disabled = true;
    try {
      if (f.id === 'fnova') {
        const s = f.elements.senha.value; if (s.length < 6) throw new Error('A senha precisa ter pelo menos 6 letras ou números.');
        const { error } = await sb.auth.updateUser({ password: s }); if (error) throw new Error(error.message);
        aviso('Senha trocada.'); location.hash = '#/meus'; return;
      }
      const email = f.elements.email.value.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Digite um e-mail válido.');
      if (f.id === 'fesq') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error && /rate/i.test(error.message)) throw new Error('Já mandamos há pouco. Espere alguns minutos e tente de novo.');
        if (error) throw new Error('Não consegui mandar agora. Tente em alguns minutos.');
        f.innerHTML = `<h2>Link enviado</h2><p>Se existe conta com <b>${esc(email)}</b>, o link chega em alguns minutos. Abra o e-mail, toque no link e crie a senha nova.</p><p class="mut peq">Não chegou? Olhe na caixa de spam.</p><a class="bt bt-w" href="#/entrar">Voltar para Entrar</a>`; return;
      }
      const senha = f.elements.senha.value;
      if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 letras ou números.');
      if (f.id === 'fcriar') {
        if (senha !== f.elements.senha2.value) throw new Error('As duas senhas não são iguais.');
        const r = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin + location.pathname } });
        if (r.error) throw new Error(/rate/i.test(r.error.message) ? 'Muitos cadastros agora. Tente em alguns minutos.' : 'Não consegui criar a conta: ' + r.error.message);
        if (r.data.user && !r.data.user.identities?.length) throw new Error('Esse e-mail já tem conta. Toque em Entrar ou em Esqueci a senha.');
        if (!r.data.session) { f.innerHTML = `<h2>Falta confirmar</h2><p>Mandamos um link para <b>${esc(email)}</b>. Abra o e-mail, toque no link e depois entre aqui.</p><a class="bt bt-w" href="#/entrar">Ir para Entrar</a>`; return; }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: senha });
        if (error) { if (/confirm/i.test(error.message)) throw new Error('Confirme sua conta pelo link que mandamos no seu e-mail.');
          let ex = f.querySelector('.aut-erro'); if (!ex) { ex = document.createElement('p'); ex.className = 'aut-erro'; b.before(ex); }
          ex.innerHTML = 'E-mail ou senha não conferem. <a href="#/esqueci" data-esq><b>Esqueci a senha, quero criar outra</b></a> · Primeira vez? <a href="#/criar">Criar conta</a>';
          throw new Error('E-mail ou senha não conferem.'); }
      } aviso('Pronto, você entrou.'); location.hash = _voltar; _voltar = '#/meus';
    } catch (x) { aviso(x.message); } finally { b.disabled = false; }
  });
  rotas.senha = async () => `<form class="cx auth" id="fnova"><h2>Crie sua senha nova</h2><p class="mut peq" style="margin:0 0 12px">Digite a senha nova (mínimo 6 letras ou números). Depois é só entrar com ela.</p>${campo('Senha nova', 'senha', 'type="password" autocomplete="new-password" required')}<button class="bt bt-p bt-w">Salvar senha</button></form>`;
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') location.hash = '#/senha'; });
  async function exigeConta(volta) { const u = await eu(); if (!u) { _voltar = volta; aviso('Entre na sua conta para continuar.'); location.hash = '#/entrar'; return null; } return u; }

  // ---------- meus projetos ----------
  const ST = { enviado: ['Recebido', 'av'], gerando: ['Engenheiro desenhando', 'av'], desenhando: ['Engenheiro desenhando', 'av'], ajuste: ['Falta uma informação', 'av'], pronto: ['Prévia pronta', 'ok'], rascunho: ['Rascunho', ''] };
  const emRev = p => !!(p && p.revisao && !p.revisao.liberado);
  // primeiro nome do cliente junto do código do pedido (pedido do Eng. Willian, 17/12/2026)
  const nome1 = d => { const n = String(d?.proprietario || '').trim().split(/\s+/)[0] || ''; return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ''; };
  const pedNome = (id, d) => `Pedido ${numPed(id)}${nome1(d) ? ' · ' + esc(nome1(d)) : ''}`;
  const selo = p => p.pago_em ? '<span class="selo ok">Pago, liberado</span>' : emRev(p) && p.status !== 'pronto' ? '<span class="selo av">Em conferência</span>' : (p.status !== 'ajuste' && p.status !== 'pronto' && temCompleto(p.dados || {})) ? '<span class="selo ok">Projeto pronto</span>' : `<span class="selo ${ST[p.status]?.[1] || ''}">${esc(ST[p.status]?.[0] || p.status)}</span>`;
  rotas.meus = async () => {
    const u = await exigeConta('#/meus'); if (!u) return null;
    if (await souAdm()) return rotas.admin(); // o dono vê todos os pedidos de todos os clientes, não só os que ele mesmo fez
    const { data } = await sb.from('projetos_pedidos').select('id,titulo,status,pago_em,criado_em,dados,revisao').eq('uid', u.id).eq('publico', true).order('criado_em', { ascending: false });
    const it = (data || []).map(p => `<a class="cx" href="#/p/${p.id}"><div><b>${pedNome(p.id, p.dados)}</b><div class="mut peq">${new Date(p.criado_em).toLocaleDateString('pt-BR')} · ${esc(p.dados?.lote_txt || '')}</div></div>${selo(p)}</a>`).join('');
    return `<div class="form-top"><h1>Meus projetos</h1><button class="lk" data-sair>Sair</button></div><p class="mut peq" style="margin:0">${esc(u.email)}</p>
<div class="lista">${it || '<div class="cx vazio"><p class="mut">Nenhum projeto ainda.</p></div>'}</div><a class="bt bt-p bt-w" href="#/novo">Novo projeto</a>`;
  };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-pdfarq]'); if (!b) return;
    const sel = b.querySelector('.selo'), t = sel.textContent; sel.textContent = 'Abrindo…';
    try {
      const { data, error } = await sb.from('projetos_arq').select('arquivo,chave,nome').eq('id', b.dataset.pdfarq).single();
      if (error || !data) throw new Error('Sem acesso a este PDF.');
      const pdf = await abrirBin(data.arquivo, data.chave);
      baixar(new Blob([pdf], { type: 'application/pdf' }), String(data.nome || 'projeto').replace(/[^\w.-]+/g, '_') + '.pdf');
    } catch (x) { aviso(x.message || 'Não consegui abrir o PDF.'); } finally { sel.textContent = t; }
  });
  // ---------- arquivos cifrados ----------
  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const absArq = a => /^https?:/.test(a) ? a : ARQ + String(a).replace(/^\/+/, '');
  async function abrirBin(arquivo, chave) {
    const r = await fetch(absArq(arquivo) + '?t=' + Date.now()); if (!r.ok) throw new Error('arquivo não encontrado');
    const buf = new Uint8Array(await r.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', b64(chave), 'AES-GCM', false, ['decrypt']);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  }
  function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function mostrarPrevia(p) {
    const box = $('#prev'); if (!box || !p.previa?.chave) return;
    for (const [i, im] of (p.previa.imagens || []).entries()) {
      const fig = box.querySelector(`[data-i="${i}"]`); if (!fig) continue;
      try { const b = await abrirBin(im.arquivo, p.previa.chave); const img = new Image(); img.alt = im.titulo || 'Prévia'; img.draggable = false; img.src = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); fig.prepend(img); fig.querySelector('.peq')?.remove(); }
      catch { const d = fig.querySelector('.peq'); if (d) d.textContent = 'Não consegui mostrar esta imagem. Atualize a página.'; }
    }
  }
  document.addEventListener('contextmenu', ev => { if (ev.target.closest && ev.target.closest('.prev')) ev.preventDefault(); });

  // ---------- pré-projeto automático (gerador da folha A1: implantação, situação, quadros, índices) ----------
  const quando = c => c?.prazo ? `em até ${esc(c.prazo)}` : 'assim que ficar pronto';
  function esperando(p, c, d, msg, adm) {
    const L = { fr: +d.testada || 0, area: +d.area_lote || (+d.testada || 0) * (+d.lado_esq || 0) };
    const conferindo = false; // sem OK do dono desde 14/12/2026
    if (temCompleto(d) && adm) return completoHtml(c, msg, true);
    if (temCompleto(d) && !conferindo) return `<section class="cx"><h2>O que acontece agora</h2><ol class="linha">${[
      ['ok', 'Agora', 'Seu projeto saiu na hora, já dentro da lei de Rio Verde (logo abaixo).'],
      ['', 'Se gostar', `Paga ${brl(VALOR)} (só o projeto, sem ART) por Pix ou cartão e baixa o PDF e o DWG sem a marca d'água.`],
      ['', 'Quer mudar algo', 'Peça um ajuste ao engenheiro pelo WhatsApp. Conversar é grátis.']].map(([k, t, x]) => `<li class="${k}"><b>${t}</b><span>${x}</span></li>`).join('')}</ol></section>
${completoHtml(c, msg)}`;
    const passos = [
      ['ok', 'Agora', 'Recebemos o rascunho e o seu pré-projeto saiu na hora (logo abaixo).'],
      conferindo ? ['av', 'Agora', 'O engenheiro está conferindo o seu projeto completo, folha por folha: planta, cortes, fachada e 3D.']
        : ['av', c?.prazo ? 'Em até ' + c.prazo : 'Próximo passo', 'O engenheiro desenha a planta da casa, cortes, fachada e a vista 3D, corrigindo o que a lei pede.'],
      ['', 'Quando ficar pronto', `O projeto aparece aqui com a marca d'água e avisamos no seu WhatsApp ${esc(fmtZap(d.whatsapp))}.`],
      ['', 'Se gostar', `Paga ${brl(VALOR)} (só o projeto, sem ART) por Pix ou cartão e baixa PDF e DWG na hora.`]];
    const arqs = `<div class="arqs"><div class="arq">${IPDF}<div><b>Projeto em PDF</b><span>Uma folha A1: planta baixa no lote, cortes, fachada, cobertura, 3D e carimbo</span></div></div><div class="arq">${ICAD}<div><b>Arquivo do AutoCAD</b><span>A folha em DXF, abre no AutoCAD e salva em DWG</span></div></div></div>`;
    const completo = adm ? `<section class="cx"><h2>Projeto completo</h2><p class="mut peq" style="margin:0 0 10px">Gerando sozinho com o lote e o questionário. Se não aparecer, toque em Tentar de novo no topo.</p>${arqs}</section>`
      : `<section class="cx"><h2>Seu projeto completo</h2><p class="mut peq" style="margin:0 0 10px">${conferindo ? 'Já está desenhado. O engenheiro está conferindo folha por folha.' : 'O engenheiro está desenhando a partir do seu rascunho.'} Assim que ficar pronto, aparece aqui com a marca d'água para você ver.</p>${arqs}<div class="down"><button class="bt bt-lock" disabled>${ICAD}Download libera após o pagamento</button></div></section>`;
    return `${adm ? completo : ''}<section class="cx"><h2>O que acontece agora</h2><ol class="linha">${passos.map(([k, t, x]) => `<li class="${k}"><b>${t}</b><span>${x}</span></li>`).join('')}</ol>
<p class="mut peq" style="margin:8px 0 0">Você não paga nada agora. Para voltar aqui, toque em Meus projetos.</p></section>
${adm ? '' : completo}
<section class="cx"><h2>Seu pré-projeto</h2><p class="mut peq" style="margin:0 0 10px">Feito na hora com as medidas do seu lote: implantação, situação, quadro de áreas e índices de Rio Verde. Toque para ampliar.</p>
<div class="prev pre" id="preproj"><figure><p class="peq">Montando…</p><figcaption>Folha A1 · pré-projeto</figcaption></figure></div></section>
${L.area ? normaBox(L) : ''}
<section class="cx">${zapBtn(c, msg)}</section>`;
  }
  // ---------- leitura do rascunho por IA (função ler-rascunho) e tela de conferir medidas ----------
  const TIPOS_C = { sala: 'Sala', cozinha: 'Cozinha', quarto: 'Quarto', suite: 'Suíte', banheiro: 'Banheiro', lavanderia: 'Lavanderia', garagem: 'Garagem', varanda: 'Varanda', area_gourmet: 'Área gourmet', circulacao: 'Circulação', escritorio: 'Escritório', despensa: 'Despensa', outro: 'Outro' };
  const PAR = { frente: 'frente', fundo: 'fundo', esquerda: 'esquerda', direita: 'direita' };
  let LEI = null; // { id, l, n, editar }
  const m2 = (a, b) => (num(a) || 0) * (num(b) || 0);
  function leituraHtml(d, adm) {
    if (d.leitura_ok) return adm ? `<section class="cx" id="leitura">${leituraResumo(d.leitura_ok, d)}</section>` : '';
    return '<section class="cx" id="leitura" hidden><div id="leibox"></div></section>';
  }
  // parte 2: a norma de Rio Verde aplicada às medidas conferidas (calculada no servidor, função projeto-gera)
  function normaPedHtml() { return '<section class="cx" id="norma" hidden></section>'; }
  function normaPreencher(r) {
    const sec = $('#norma'); if (!sec || !r) return;
    const q = r.quadro || {}, c = r.casa || {}, lista = r.lista || [], confere = r.confere || [], inclui = r.inclui || [];
    const tx = [[br(q.to, 0) + '%', 'Ocupação do lote (máximo 70%)'], [br(q.perm, 0) + '%', 'Área de grama ou terra (mínimo 20%)'], [br(c.largura) + ' x ' + br(c.comprimento) + ' m', `Casa no chão, ${br(c.area, 1)} m²`], [br(r.rec?.frente) + ' m', 'Livre na frente da casa']];
    sec.innerHTML = `<h2>O que ajustamos pela lei de Rio Verde</h2>
${lista.length ? `<p class="mut peq" style="margin:0 0 10px">Você não precisa desenhar de novo. O projeto já sai assim.</p><div class="cor">${lista.map(i => `<article><h3>${esc(i.t)}</h3><p>${esc(i.d)}</p></article>`).join('')}</div>` : '<p>Seu rascunho já está dentro da lei de Rio Verde. Não precisamos mudar nada.</p>'}
${confere.length ? `<div class="alerta">O engenheiro confere:<ul>${confere.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
<div class="regras" style="margin-top:12px">${tx.map(([v, t]) => `<div class="regra"><b>${esc(v)}</b><span>${esc(t)}</span></div>`).join('')}</div>
<p class="peq" style="margin:12px 0 4px"><b>Também vai no projeto</b></p><ul class="peq" style="margin:0;padding-left:18px">${inclui.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    sec.hidden = false; const sf = sec.closest('details.sanfona'); if (sf) { sf.hidden = false; sec.querySelector(':scope > h2')?.remove(); } verMais(sec);
  }
  function leituraResumo(l, d = {}) {
    const c = numerarC((l.comodos || []).map(x => ({ ...x }))), tot = c.reduce((s, x) => s + m2(x.largura, x.comprimento), 0);
    const fonte = d.leitura_fonte || 'manual';
    const nota = fonte === 'foto' ? '<p class="lei-adm"><b>Lido da foto do rascunho.</b> Confira com a foto antes do OK.</p>'
      : fonte === 'padrao' ? `<p class="lei-adm"><b>Leitura pendente.</b> Saiu o layout padrão do questionário, dentro do lote. ${d.leitura_pendente ? 'A leitura da foto não deu certo agora (' + esc(d.leitura_motivo || 'limite do dia') + '). Toque em Ler a foto de novo mais tarde.' : 'A leitura da foto ainda não está ligada. Confira as medidas.'}</p>` : '';
    return `<div class="form-top" style="margin:0"><h2>Medidas da casa</h2><button class="bt bt-sm" data-lei="mudar">Editar medidas</button></div>${nota}
<p class="mut peq" style="margin:0 0 10px">Casa de ${br(l.casa?.largura)} x ${br(l.casa?.comprimento)} m · ${c.length} cômodos · ${br(tot)} m² somando os cômodos${l.garagem?.tem ? ` · garagem para ${l.garagem.vagas || 1} carro${(l.garagem.vagas || 1) > 1 ? 's' : ''}` : ''}</p>
<div class="lei-res">${c.map(x => `<div><b>${esc(x.nome)}</b><span>${br(x.largura)} x ${br(x.comprimento)} m</span></div>`).join('')}</div>${d.leitura_pendente || fonte === 'foto' ? '<div class="bts2" style="margin-top:12px"><button class="bt" data-lei="foto">Ler a foto de novo</button></div>' : ''}`;
  }
  // projeto completo gerado sozinho: a função lê a foto (Gemini, se a chave estiver ligada);
  // sem chave, ou se a leitura falhar, fica a planta padrão do questionário (planta.js), dentro do lote.
  async function gerarProjeto(id, d, forcar = false) {
    let padrao = null; // planta padrão do questionário, feita no servidor
    try { const r = await sb.functions.invoke('projeto-gera', { body: { pedido: id, padrao: true } }); padrao = r.data?.padrao || null; } catch { }
    try {
      const { data, error } = await sb.functions.invoke('ler-rascunho', { body: { pedido: id, acao: 'gerar', padrao, forcar } });
      if (error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui gerar agora.'); }
      return data;
    } catch (x) { console.error(x); return { erro: x.message }; }
  }
  let LEI_TENTA = 0;
  async function leituraIni(p, acao = 'ler') {
    if (p.dados?.leitura_ok && acao === 'ler') return;
    const sec = $('#leitura'); if (!sec) return;
    if (!(await souAdm()) && p.uid && p.uid !== (await eu())?.id) { sec.remove(); return; }
    let d = p.dados; if (!d) { const { data } = await sb.from('projetos_pedidos').select('dados').eq('id', p.id).maybeSingle(); d = data?.dados || {}; }
    sec.hidden = false; sec.innerHTML = '<p class="lei-load">Aguarde, gerando o projeto completo<span class="pts"><i></i><i></i><i></i></span></p><p class="env-av">Não feche esta página. Leva cerca de 1 minuto.</p>';
    const r = await gerarProjeto(p.id, d, acao === 'reler');
    // 21/12/2026 (Eng. Willian: "tem que ler o rascunho"): com foto, o site não usa a planta padrão; espera e tenta de novo sozinho
    if (r?.aguardando) {
      if (!$('#leitura')) return;
      LEI_TENTA = (LEI_TENTA || 0) + 1;
      const seg = LEI_TENTA <= 3 ? 60 : 180;
      sec.innerHTML = `<p class="lei-load">Estamos lendo o seu rascunho<span class="pts"><i></i><i></i><i></i></span></p><p class="env-av">O leitor de rascunhos está ocupado agora. O site tenta de novo sozinho em ${seg >= 120 ? Math.round(seg / 60) + ' minutos' : '1 minuto'}. Pode deixar esta página aberta ou voltar mais tarde: o projeto só sai do seu desenho.</p>`;
      if (LEI_TENTA <= 8) setTimeout(() => { if ($('#leitura') && location.hash.includes(p.id)) leituraIni(p, acao === 'reler' ? 'reler' : 'ler'); }, seg * 1000);
      return;
    }
    LEI_TENTA = 0;
    if (r?.ok) { aviso(r.fonte === 'foto' ? 'Projeto gerado pela foto do rascunho.' : 'Projeto gerado com as medidas padrão.'); return render(); }
    if (!$('#leitura')) return;
    sec.innerHTML = `<p class="alerta">${esc(r?.erro || 'Não consegui gerar o projeto agora.')}</p><div class="bts2"><button class="bt" data-lei="tentar">Tentar de novo</button></div>`;
  }
  function leituraForm() {
    const box = $('#leibox'); if (!box || !LEI) return;
    const l = LEI.l, g = l.garagem || {};
    const linha = (x, i) => {
      const jan = (x.janelas || []).map(j => PAR[j.parede] || j.parede), info = [jan.length ? `${jan.length} janela${jan.length > 1 ? 's' : ''} (${[...new Set(jan)].join(', ')})` : 'sem janela', x.portas ? `${x.portas} porta${x.portas > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
      return `<div class="lei-c" data-i="${i}"><input class="inp" name="nome" value="${esc(x.nome)}" maxlength="40" aria-label="Nome do cômodo">
<div class="lei-m"><input class="inp" name="lg" inputmode="decimal" value="${x.largura ? br(x.largura) : ''}" placeholder="0,00" aria-label="Largura"><span>x</span><input class="inp" name="cp" inputmode="decimal" value="${x.comprimento ? br(x.comprimento) : ''}" placeholder="0,00" aria-label="Comprimento"><b class="lei-a">${br(m2(x.largura, x.comprimento))} m²</b></div>
${LEI.adm ? `<div class="lei-pos"><label>X <input class="inp" name="px" inputmode="decimal" value="${br(+x.x || 0)}" aria-label="Distância da esquerda da casa"></label><label>Y <input class="inp" name="py" inputmode="decimal" value="${br(+x.y || 0)}" aria-label="Distância da frente da casa"></label><label>Janela <select class="inp" name="jan"><option value="">sem</option>${Object.keys(PAR).map(k => `<option value="${k}" ${x.janelas?.[0]?.parede === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>` : `<small>${esc(info)}</small>`}<button type="button" class="lei-x" data-lei="tira" data-i="${i}" aria-label="Tirar ${esc(x.nome)}">×</button></div>`;
    };
    box.innerHTML = `${l.legivel === false ? `<p class="alerta">${esc(l.aviso || 'Não deu para ler bem a foto.')} Corrija abaixo ou mande outra foto.</p>` : ''}
${LEI.adm ? `<p class="lei-adm"><b>Só você vê.</b> Olhe a foto e corrija o que precisar, em metros. X é a distância do lado esquerdo da casa (olhando da rua) até o cômodo, e Y é a distância da frente da casa até o cômodo. Ao tocar em Salvar, o projeto completo aparece logo abaixo para você conferir. O cliente só vê depois que você tocar em OK.</p>` : '<p class="mut peq" style="margin:0 0 12px">A inteligência artificial leu a foto. Confira cada medida e corrija o que estiver diferente do seu desenho. Medidas em metros.</p>'}
<div class="lei-foto" id="leifoto"></div>
<form id="leiform" novalidate>
<div class="g2">${campo('Largura da casa', 'casa_l', `inputmode="decimal" value="${l.casa?.largura ? br(l.casa.largura) : ''}" placeholder="0,00"`)}${campo('Comprimento da casa', 'casa_c', `inputmode="decimal" value="${l.casa?.comprimento ? br(l.casa.comprimento) : ''}" placeholder="0,00"`)}</div>
<div class="lei-gar"><label><input type="checkbox" name="gar" ${g.tem ? 'checked' : ''}> Tem garagem</label>
<label>Carros <select class="inp" name="vagas">${[1, 2, 3, 4].map(v => `<option ${(g.vagas || 1) === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
<label><input type="checkbox" name="cob" ${g.coberta ? 'checked' : ''}> Coberta</label></div>
<h3 class="lei-h">Cômodos <span class="mut" id="leitot"></span></h3>
<div class="lei-l">${l.comodos.map(linha).join('')}</div>
<button type="button" class="lk" data-lei="mais">+ Colocar cômodo</button>
${(l.duvidas || []).length ? `<div class="alerta"><b>Confira com atenção:</b><ul>${l.duvidas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
<div class="bts2" style="margin-top:14px"><button type="submit" class="bt bt-p">${LEI.adm ? 'Salvar medidas e ver o projeto' : 'Está certo'}</button></div>
</form>`;
    leituraTotal(); leituraFoto();
  }
  async function leituraFoto() {
    const el = $('#leifoto'); if (!el || !LEI) return;
    const { data } = await sb.from('projetos_fotos').select('img').eq('pedido_id', LEI.id).order('criado_em').limit(1).maybeSingle();
    if (data?.img && $('#leifoto')) el.innerHTML = `<a href="${data.img}" data-zoom><img src="${data.img}" alt="Foto do rascunho"></a><span class="mut peq">${LEI.adm ? 'Rascunho do cliente' : 'Seu rascunho'}. Toque para ampliar.</span>`;
  }
  function leituraLer() {
    const f = $('#leiform'); if (!f || !LEI) return;
    const l = LEI.l; l.casa = { largura: num(f.elements.casa_l.value) || 0, comprimento: num(f.elements.casa_c.value) || 0 };
    l.garagem = { tem: f.elements.gar.checked, vagas: +f.elements.vagas.value || 1, coberta: f.elements.cob.checked };
    f.querySelectorAll('.lei-c').forEach(r => { const x = l.comodos[+r.dataset.i]; if (!x) return; x.nome = r.querySelector('[name=nome]').value.trim() || 'Cômodo'; x.largura = num(r.querySelector('[name=lg]').value) || 0; x.comprimento = num(r.querySelector('[name=cp]').value) || 0;
      if (!x.tipo || x.tipo === 'outro') x.tipo = tipoDe(x.nome);
      const px = r.querySelector('[name=px]'); if (px) { x.x = num(px.value) || 0; x.y = num(r.querySelector('[name=py]').value) || 0; const j = r.querySelector('[name=jan]').value; if (!j) x.janelas = []; else if (x.janelas?.[0]?.parede !== j) x.janelas = [{ parede: j, largura: 1.2 }]; } });
    return l;
  }
  // 21/12/2026 (regra do Eng. Willian): mais de um do mesmo tipo sai numerado (Quarto 1, Quarto 2, Banheiro 1...), igual na planta
  const NUMC = [['Quarto', /^(quarto|dormit[oó]rio)$/i], ['Suíte', /^su[ií]te$/i], ['Banheiro', /^(banheiro|wc|bwc|banho)$/i], ['Varanda', /^varanda$/i], ['Área', /^[aá]rea$/i]];
  function numerarC(cs) {
    const base = n => String(n || '').trim().replace(/\s*(\(\s*\d+\s*\)|[-#]?\s*(n[ºo°.]\s*)?\d+)\s*$/i, '').trim();
    const numDe = n => { const m = String(n || '').match(/(\d+)\s*\)?\s*$/); return m ? +m[1] : 0; };
    for (const [rot, re] of NUMC) {
      const gs = cs.filter(c => re.test(base(c.nome))); if (gs.length < 2) continue; // um só: fica como o cliente escreveu
      const usados = new Set(), fica = gs.map(c => { const k = numDe(c.nome); if (k && !usados.has(k)) { usados.add(k); return k; } return 0; });
      let prox = 1; gs.forEach((c, i) => { let k = fica[i]; if (!k) { while (usados.has(prox)) prox++; k = prox; usados.add(k); } c.nome = rot + ' ' + k; }); // número que o cliente deu fica
    }
    return cs;
  }
  const tipoDe = n => { n = String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); for (const [re, t] of [[/suite/, 'suite'], [/quarto|dormit/, 'quarto'], [/banh|wc|lavabo/, 'banheiro'], [/cozinha|copa/, 'cozinha'], [/sala|estar|jantar/, 'sala'], [/lavand|servico/, 'lavanderia'], [/garag/, 'garagem'], [/varand|alpend/, 'varanda'], [/gourmet|churras/, 'area_gourmet'], [/corredor|circula|hall/, 'circulacao'], [/escrit/, 'escritorio'], [/despensa/, 'despensa']]) if (re.test(n)) return t; return 'outro'; };
  // ---------- dono: conferiu o projeto completo? OK envia ao cliente (grava liberado_em) ----------
  const avisoZap = (p, d) => `Olá, ${String(d.proprietario || '').split(' ')[0]}! Seu projeto arquitetônico (pedido ${numPed(p.id)}) está pronto. Veja com a marca d'água e, se gostar, compre e baixe na hora: ${location.origin + location.pathname}#/p/${p.id}`;
  function okHtml(p) {
    const d = p.dados || {};
    const baixa = `<div class="bts2"><button class="bt" data-final="pdf">${IBX}PDF sem marca</button><button class="bt" data-final="dxf">${IBX}DXF (AutoCAD)</button></div>`;
    return `<section class="cx okbox ok-on" id="okbox"><div class="ok-tt"><span class="ok-ck">${ICK}</span><div><h2>O cliente já vê este projeto</h2><p class="mut peq">Ele vê com a marca d'água e pode comprar e baixar na hora por ${brl(VALOR)}, sem esperar você.</p></div></div>
${d.whatsapp ? `<a class="bt bt-z bt-w" target="_blank" rel="noopener" href="${esc(zapUrl(d.whatsapp, avisoZap(p, d)))}">${IZ}Avisar o cliente no WhatsApp</a>` : ''}
${baixa}<button class="bt bt-w" data-vcli="1">Ver como o cliente vê</button></section>`;
  }
  async function okAcao(t) {
    const id = pedidoDaTela(); if (!id || !(await souAdm())) return;
    const tirar = t.dataset.ok === 'tirar';
    if (tirar && !confirm('Tirar o projeto da conta do cliente? Ele volta a ver "o engenheiro está conferindo".')) return;
    const txt = t.innerHTML; t.disabled = true; t.textContent = 'Salvando…';
    const { error } = await sb.from('projetos_pedidos').update({ liberado_em: tirar ? null : new Date().toISOString(), atualizado_em: new Date().toISOString() }).eq('id', id).is('pago_em', null);
    if (error) { t.disabled = false; t.innerHTML = txt; return aviso('Não consegui salvar: ' + error.message); }
    aviso(tirar ? 'Tirado do cliente.' : 'Enviado. Agora avise o cliente no WhatsApp.'); await render();
    if (!tirar) $('#okbox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function leituraTotal() {
    const f = $('#leiform'); if (!f) return; let t = 0;
    f.querySelectorAll('.lei-c').forEach(r => { const a = m2(r.querySelector('[name=lg]').value, r.querySelector('[name=cp]').value); t += a; r.querySelector('.lei-a').textContent = br(a) + ' m²'; });
    const el = $('#leitot'); if (el) el.textContent = '· ' + br(t) + ' m²';
  }
  document.addEventListener('input', ev => { if (ev.target.form?.id === 'leiform') leituraTotal(); });
  document.addEventListener('change', async ev => {
    const inp = ev.target.closest && ev.target.closest('[data-dxfvolta]'); if (!inp || !inp.files || !inp.files[0]) return;
    const f = inp.files[0], msg = $('#dxfmsg'), dizer = t => { if (msg) msg.textContent = t; };
    if (!/\.dxf$/i.test(f.name)) { inp.value = ''; return dizer('Esse arquivo não é DXF. No AutoCAD, use Salvar como > DXF (o site não lê o DWG).'); }
    if (f.size > 12e6) { inp.value = ''; return dizer('O DXF passou de 12 MB. Apague o que não é da planta e salve de novo.'); }
    dizer('Lendo a planta corrigida…');
    try { const txt = await f.text(); const { data, error } = await sb.functions.invoke('dxf-volta', { body: { pedido: inp.dataset.dxfvolta, dxf: txt } });
      if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui ler o DXF agora.'); }
      aviso(`Planta corrigida lida: ${data.achados} de ${data.total} cômodos e ${data.vaos} portas, vãos e janelas.${data.mudou && data.mudou.length ? ' Mudou: ' + data.mudou.join(', ') + '.' : ''}${data.avisos && data.avisos.length ? ' ' + data.avisos.join(' ') : ''} O projeto foi gerado de novo.`);
      render(); }
    catch (x) { dizer(x.message); inp.value = ''; }
  });
  document.addEventListener('submit', async ev => {
    if (ev.target.id !== 'leiform') return; ev.preventDefault();
    const l = leituraLer(); if (!l) return;
    numerarC(l.comodos); // 21/12/2026: Quarto 1, Quarto 2 já gravados assim
    const falta = l.comodos.find(x => !x.largura || !x.comprimento);
    if (!l.comodos.length) return aviso('Coloque pelo menos um cômodo.');
    if (falta) return aviso(`Falta a medida de ${falta.nome}.`);
    if (!l.casa.largura || !l.casa.comprimento) return aviso('Falta a largura ou o comprimento da casa.');
    const bt = ev.target.querySelector('[type=submit]'); bt.disabled = true; bt.textContent = 'Salvando…';
    try {
      const { data, error } = await sb.functions.invoke('ler-rascunho', { body: { pedido: LEI.id, acao: 'conferir', leitura: l } });
      if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui salvar.'); }
      const adm = LEI.adm; LEI = null; aviso(adm ? 'Medidas salvas. Confira o projeto e toque em OK.' : 'Medidas salvas. O engenheiro vai conferir.'); render();
    } catch (x) { aviso(x.message); bt.disabled = false; bt.textContent = LEI?.adm ? 'Salvar medidas e ver o projeto' : 'Está certo'; }
  });
  async function leituraAcao(t) {
    const a = t.dataset.lei;
    if (a === 'tentar') return leituraIni({ id: pedidoDaTela() }, 'ler');
    if (a === 'foto') { if (!confirm('Ler a foto do rascunho de novo? A planta atual será trocada.')) return; t.disabled = true; t.textContent = 'Lendo a foto…'; return leituraIni({ id: pedidoDaTela() }, 'reler'); }
    if (a === 'mudar') {
      const id = pedidoDaTela(); const { data: p } = await sb.from('projetos_pedidos').select('id,dados').eq('id', id).maybeSingle(); if (!p) return;
      const sec = $('#leitura'); sec.innerHTML = '<h2>Confira as medidas do seu rascunho</h2><div id="leibox"></div>';
      LEI = { id, l: JSON.parse(JSON.stringify(p.dados.leitura_ok || p.dados.leitura)), n: p.dados.leituras || 3, adm: await souAdm() }; numerarC(LEI.l.comodos || []); return leituraForm();
    }
    if (!LEI) return;
    leituraLer();
    if (a === 'tira') { LEI.l.comodos.splice(+t.dataset.i, 1); return leituraForm(); }
    if (a === 'mais') { LEI.l.comodos.push({ nome: 'Cômodo', tipo: 'outro', largura: 0, comprimento: 0, x: 0, y: 0, janelas: [], portas: 1 }); leituraForm(); const r = [...document.querySelectorAll('.lei-c')].pop(); r?.querySelector('[name=nome]')?.select(); }
  }
  // ---------- parte 3: projeto completo gerado aqui no navegador (folha única A1), com marca d'água ----------
  const temCompleto = d => !!(d && d.leitura_ok && +d.testada > 0);
  function completoHtml(c, msg, adm) {
    return `<section class="cx" id="projc"><h2>Seu projeto</h2><p class="mut peq" style="margin:0 0 10px">Uma folha A1 no padrão da Prefeitura de Rio Verde, a fachada e o 3D humanizados e a planta humanizada, colorida e com móveis, com as opções de leiaute que passaram na conferência. Toque na folha para ampliar.</p>
<div class="prev livre pre projc" id="projcf">${['Folha única A1 · Planta, cortes, fachada e 3D'].map((t, i) => `<figure data-f="${i}"><p class="peq">Desenhando…</p><figcaption>${t}</figcaption></figure>`).join('')}</div>
<div id="projav"></div>
<button class="bt bt-p bt-w" data-vpdf style="margin-top:12px">${IPDF}Ver o projeto em PDF${adm ? ' (com marca)' : " (com marca d'água)"}</button>
<div style="margin-top:12px">${c?.whatsapp ? `<a class="bt bt-z" target="_blank" rel="noopener" href="${esc(zapUrl(c.whatsapp, msg.replace('Tenho uma dúvida:', 'Quero pedir um ajuste no projeto:')))}">${IZ}Pedir ajuste ao engenheiro</a>` : ''}</div></section>`;
  }
  // 25/12/2026 (Eng. Willian: "ninguém conseguir baixar o negócio sem pagar"): o cliente não recebe mais o desenho (SVG) da folha,
  // só a imagem (PNG) com a marca d'água já dentro, feita no servidor (função projeto-folha); aqui as fotos do 3D entram por cima.
  const pngs = new Map();
  function pngFolha(f) {
    if (!pngs.has(f.key)) pngs.set(f.key, (async () => {
      for (let k = 0; k < 2; k++) { try { const r = await sb.functions.invoke('projeto-folha', { body: { pedido: f.pedido, key: f.key } }); if (r.data instanceof Blob && r.data.size > 1000) return r.data; } catch (x) { console.error(x); } }
      pngs.delete(f.key); throw new Error('folha');
    })());
    return pngs.get(f.key);
  }
  const caixaF = (f, cor) => f.svg ? caixaFolha(f.svg, cor) : (f.caixas || {})[cor === '#fefefc' ? 'F' : 'P'] || null;
  async function folhaSrc(f, fotos) {
    if (f.svg) return marcaDagua(svgFotos(f.svg, fotos));
    const url = URL.createObjectURL(await pngFolha(f));
    try {
      const im = new Image(); im.src = url; await im.decode();
      const W = 3600, H = Math.round(W * 594 / 841), k = W / 841, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H);
      const caixa = async (u, b) => { if (!b) return; const [bx, by, bw, bh] = b.map(v => v * k);
        if (fotos === 'carregando') { x.fillStyle = '#eef2f6'; x.fillRect(bx, by, bw, bh); x.fillStyle = '#64748b'; x.font = `${Math.round(Math.max(3, Math.min(b[2], b[3]) * 0.06) * k)}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Gerando a foto do 3D…', bx + bw / 2, by + bh / 2); }
        else if (u) { const ft = new Image(); ft.src = u; await ft.decode(); const s = Math.max(bw / ft.width, bh / ft.height), sw = bw / s, sh = bh / s; x.fillStyle = '#ffffff'; x.fillRect(bx, by, bw, bh); x.drawImage(ft, (ft.width - sw) / 2, (ft.height - sh) / 2, sw, sh, bx, by, bw, bh); }
        else return;
        x.strokeStyle = '#1f2a37'; x.lineWidth = 0.4 * k; x.strokeRect(bx, by, bw, bh); };
      if (fotos && temCaixas(f)) { await caixa(fotos === 'carregando' ? 1 : fotos.F, caixaF(f, '#fefefc')); await caixa(fotos === 'carregando' ? 1 : fotos.P, caixaF(f, '#fefefd')); }
      const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.86)); if (!b) throw 0;
      return URL.createObjectURL(b);
    } finally { URL.revokeObjectURL(url); }
  }
  async function marcaDagua(svg) { // a marca d'água já vem dentro do SVG (servidor); aqui só vira imagem
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const im = new Image(); im.src = url; await im.decode();
      const W = 3600, H = Math.round(W * 594 / 841), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H);
      const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.86)); if (!b) throw 0;
      return URL.createObjectURL(b);
    } finally { URL.revokeObjectURL(url); }
  }
  // PDF para ver: a folha já com a marca d'água (as mesmas imagens da tela), montadas aqui no navegador
  async function pdfMarca(btn) {
    const ims = [...document.querySelectorAll('#projcf figure img')];
    if (!ims.length || document.querySelector('#projcf .peq')) return aviso('A folha ainda está sendo desenhada. Espere um instante.');
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Montando o PDF…';
    try {
      if (!window.jspdf) await new Promise((ok, err) => { const sc = document.createElement('script'); sc.src = '/vendor/jspdf.umd.min.js'; sc.onload = ok; sc.onerror = () => err(new Error('Não consegui montar o PDF. Tente de novo.')); document.head.appendChild(sc); });
      const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a1' });
      for (const [i, im] of ims.entries()) {
        const b = new Uint8Array(await (await fetch(im.src)).arrayBuffer());
        if (i) doc.addPage('a1', 'landscape'); doc.addImage(b, 'JPEG', 0, 0, 841, 594, 'f' + i, 'FAST');
      }
      const nm = 'PROJETO_' + numPed(pedidoDaTela()) + '_COM_MARCA.pdf';
      baixar(new Blob([doc.output('arraybuffer')], { type: 'application/pdf' }), nm);
    } catch (x) { aviso(x.message || 'Não consegui montar o PDF.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }
  async function completoIni(id, d) {
    const box = $('#projcf'); if (!box) return;
    let g = null, pl = null;
    try { const r = await sb.functions.invoke('projeto-gera', { body: COMOCLI ? { pedido: id, raster: true } : { pedido: id } }); pl = r.data?.pergunta_lote || null; g = r.data?.folhas ? r.data : null; } catch (x) { console.error(x); }
    // o lote desenhado no rascunho é diferente do que foi digitado: o cliente escolhe antes de desenhar (nunca escolhemos sozinhos)
    if (pl) {
      const m = v => `${br(v.frente)} x ${br(v.fundo)} m`;
      box.innerHTML = `<div class="alerta" style="margin:0"><b>Qual é a medida certa do lote?</b><p style="margin:6px 0 0">No rascunho o lote está com <b>${m(pl.desenho)}</b>, mas no formulário foi digitado <b>${m(pl.digitado)}</b>. Escolha a medida certa para desenharmos o projeto.</p>
<div class="bts2" style="margin-top:10px"><button class="bt bt-p" data-lote="desenho" data-ped="${esc(id)}">Vale o rascunho (${m(pl.desenho)})</button><button class="bt" data-lote="digitado" data-ped="${esc(id)}">Vale o digitado (${m(pl.digitado)})</button></div></div>`;
      $('#pagar')?.remove(); document.querySelector('[data-vpdf]')?.remove(); return;
    }
    if (!g) { box.querySelectorAll('.peq').forEach(q => q.textContent = 'Não consegui desenhar agora. Atualize a página ou fale com o engenheiro.'); return; }
    normaPreencher(g.norma);
    const av = $('#projav');
    if (g.revisao) { // segurado: a tela inteira diz isso (selo, linha do tempo e a caixa do dono)
      document.querySelectorAll('.selo').forEach(x => { if (/Projeto pronto/.test(x.textContent)) { x.className = 'selo av'; x.textContent = 'Em conferência'; } });
      document.querySelectorAll('.linha li span').forEach(x => { if (/saiu na hora, já dentro/.test(x.textContent)) x.textContent = 'Seu projeto foi desenhado. O engenheiro está conferindo antes de mostrar.'; });
      const ok = $('#okbox'); if (ok) { ok.classList.remove('ok-on'); const h = ok.querySelector('h2'), q = ok.querySelector('.ok-tt p'); if (h) h.textContent = 'O cliente ainda não vê este projeto'; if (q) q.textContent = 'A conferência automática segurou (veja o motivo acima). Corrija em Editar medidas ou libere assim mesmo.'; }
    }
    // conferência automática: se o gerador não conseguiu deixar tudo certo sozinho, o cliente não vê nem paga; o dono vê o porquê
    if (g.revisao && (!g.folhas.length || COMOCLI)) {
      box.innerHTML = `<div class="okk" style="margin:0">O engenheiro está conferindo o seu projeto antes de mostrar. Ele fica pronto aqui na sua conta.</div>`;
      $('#pagar')?.remove(); document.querySelector('[data-vpdf]')?.remove(); return;
    }
    if (av) av.innerHTML = (g.revisao ? `<div class="alerta" style="margin-top:12px"><b>A conferência automática segurou este projeto. O cliente ainda não vê nem pode pagar.</b><ul>${(g.erros || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>Corrija em "Editar medidas" acima, ou libere assim mesmo.<div style="margin-top:8px"><button class="bt" data-liberar="${esc(id)}">Liberar para o cliente assim mesmo</button></div></div>` : '')
      + (g.liberado && g.erros?.length ? `<div class="alerta" style="margin-top:12px">Você liberou este projeto para o cliente mesmo com: ${g.erros.map(esc).join(' ')}</div>` : '')
      + (g.ajustes?.length ? `<div class="okk" style="margin-top:12px">Ajustes automáticos para a casa ficar dentro das regras:<ul>${g.ajustes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '')
      + (g.avisos?.length ? `<div class="alerta" style="margin-top:12px">O engenheiro confere:<ul>${g.avisos.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '');
    verMais(av);
    // 24/12/2026 (Eng. Willian: "aparece um desenho, depois demora e o desenho melhora; tem que ser rápido"): as fotos do 3D já tiradas
    // ficam guardadas no servidor e entram na folha na hora; se ainda não existem, a caixa mostra "gerando a foto" no lugar do desenho simples
    const salvas = (!g.revisao || !COMOCLI) ? await fotosSalvas(id, g) : null;
    g.folhas.forEach(f => { f.pedido = id; });
    await Promise.all(g.folhas.map(async (f, i) => {
      let fig = box.querySelector(`[data-f="${i}"]`);
      if (!fig) { box.insertAdjacentHTML('beforeend', `<figure data-f="${i}"><p class="peq">Desenhando…</p><figcaption>${esc(f.titulo || 'Folha ' + (i + 1))}</figcaption></figure>`); fig = box.querySelector(`[data-f="${i}"]`); }
      try { const src = await folhaSrc(f, salvas || (temCaixas(f) && (!g.revisao || !COMOCLI) ? 'carregando' : null)); fig.insertAdjacentHTML('afterbegin', `<a data-zoom href="${src}"><img alt="${esc(f.titulo)}" src="${src}" draggable="false"></a>`); fig.querySelector('.peq')?.remove(); }
      catch (x) { console.error(x); const q = fig.querySelector('.peq'); if (q) q.textContent = 'Não consegui mostrar esta folha. Atualize a página.'; }
    }));
    fotos3dIni(id, box, g, !!salvas);
    // Passeio 3D (pedido do Eng. Willian em 18/12/2026): a casa do pedido em 3D, com o bonequinho para andar por dentro e por fora.
    // A página passeio.html pede só a geometria à função passeio-3d (sem nome, CPF ou endereço).
    $('.p3d')?.remove(); /* 21/12/2026 (Eng. Willian): em conferência o dono ainda vê o 3D; o cliente só depois de liberado */ if (!g.revisao || !COMOCLI) box.insertAdjacentHTML('afterend', `<div class="p3d" style="margin-top:14px"><p style="margin:0 0 8px;font-weight:600">${g.revisao ? 'Ver em 3D (só você vê enquanto o projeto está em conferência).' : 'Sua casa está pronta! Ande por dentro e por fora dela em 3D.'}</p><div class="bts2 b3dv"><a class="bt" href="passeio.html?v=53&p=${encodeURIComponent(id)}&m=jogo">Visualizar casa 3D</a><a class="bt" href="passeio.html?v=53&p=${encodeURIComponent(id)}&m=3d">Ver a casa em 360°</a></div></div>`);
    r3dIni(id);
  }
  // 22/12/2026 (Eng. Willian: "na planta humanizada, por que você já não bota a imagem que a gente fez no modo jogo? Ela tá tão bonita"):
  // fotos tiradas do próprio 3D da casa (fachada, perspectivas, aérea e planta humanizada em 3D), no lugar do 3D humanizado desenhado.
  // O 3D abre escondido (passeio.html?fotos=1), tira as fotos e manda para esta página; antes do pagamento levam a marca d'água.
  const temCaixas = x => !!x && (typeof x === 'string' ? /fill="#fefef[cd]"/.test(x) : x.svg ? temCaixas(x.svg) : !!(x.caixas && (x.caixas.F || x.caixas.P)));
  function caixaFolha(svg, cor) { const m = svg.match(new RegExp('<polygon points="([^"]+)" fill="' + cor + '"')); if (!m) return null; const p = m[1].trim().split(/\s+/).map(q => q.split(',').map(Number)); const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
  // fotos: { F: fachada, P: perspectiva } (data URL) ou 'carregando' (caixa clara com aviso) ou null (folha como veio do servidor)
  function svgFotos(svg, fotos) {
    if (!fotos || !temCaixas(svg)) return svg;
    const img = (u, b) => { if (!b) return ''; const borda = `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="none" stroke="#1f2a37" stroke-width="0.4"/>`;
      if (fotos === 'carregando') { const fs = Math.max(3, Math.min(b[2], b[3]) * 0.06); return `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="#eef2f6"/><text x="${b[0] + b[2] / 2}" y="${b[1] + b[3] / 2}" font-size="${fs}" fill="#64748b" text-anchor="middle" font-family="Arial, sans-serif">Gerando a foto do 3D…</text>` + borda; }
      return u ? `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="#ffffff"/><image href="${u}" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" preserveAspectRatio="xMidYMid slice"/>` + borda : ''; };
    const extra = img(fotos.F, caixaFolha(svg, '#fefefc')) + img(fotos.P, caixaFolha(svg, '#fefefd'));
    return extra ? svg.replace(/<\/svg>\s*$/, extra + '</svg>') : svg;
  }
  // marca d'água das fotos antes do pagamento (a mesma da galeria)
  async function marcarFoto(u) { try { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(-0.42); x.font = `700 ${Math.round(c.width / 22)}px Inter, Arial, sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.32)'; x.strokeStyle = 'rgba(31,42,55,0.18)'; x.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { x.fillText('PRÉVIA · WF ENGENHARIA', 0, k * c.height / 3.2); x.strokeText('PRÉVIA · WF ENGENHARIA', 0, k * c.height / 3.2); } x.restore(); return c.toDataURL('image/jpeg', 0.86); } catch (e) { return u; } }
  // fotos já guardadas no servidor para esta casa (mesma chave): entram na folha na hora, sem abrir o 3D
  async function fotosSalvas(id, g) {
    try { if (!(g.folhas || []).some(f => temCaixas(f))) return null;
      // o servidor só devolve as fotos se forem da casa atual (chave = desenho do rascunho conferido) e se o pedido for de quem pede
      const r = await sb.rpc('projetos_fotos3d_dono', { p: id }); const d = Array.isArray(r.data) ? r.data[0] : r.data;
      if (!d || (!d.fachada && !d.perspectiva)) return null;
      const marca = !!$('#pagar'); return { F: d.fachada && (marca ? await marcarFoto(d.fachada) : d.fachada), P: d.perspectiva && (marca ? await marcarFoto(d.perspectiva) : d.perspectiva) };
    } catch { return null; }
  }
  async function folhaComFotos(box, g, its) {
    const ft = t => (its.find(i => i.t === t) || {}).u, fotos = its === 'volta' ? null : { F: ft('Fachada'), P: ft('Perspectiva da frente') || ft('Vista aérea') };
    if (fotos && !fotos.F && !fotos.P) return;
    for (const [i, f] of (g.folhas || []).entries()) {
      if (!temCaixas(f)) continue;
      const src = await folhaSrc(f, fotos), fig = box.querySelector(`[data-f="${i}"]`); if (!fig) continue;
      const a = fig.querySelector('a[data-zoom]'), im = fig.querySelector('img'), velho = im?.src; if (a) a.href = src; if (im) im.src = src; if (velho && velho.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(velho), 4000);
    }
  }
  // 23/12/2026 (Eng. Willian: "Arrumar o PDF final"): guarda no servidor as fotos limpas do 3D (fachada e perspectiva), já cortadas no
  // tamanho das caixas da folha, para o PDF final pago sair com elas. Só o dono do pedido ou o admin conseguem gravar.
  async function guardaFotos(id, g, fotos) {
    try {
      const fl = (g.folhas || []).find(f => temCaixas(f)); if (!fl) return;
      const prop = cor => { const b = caixaF(fl, cor); return b ? b[2] / (b[3] || 1) : 0; };
      const ft = t => (fotos.find(f => f.titulo === t) || {}).url;
      const corta = async (u, r) => { if (!u || !(r > 0)) return null; const im = new Image(); im.src = u; await im.decode(); let w = im.width, h = w / r; if (h > im.height) { h = im.height; w = h * r; }
        const W = Math.min(1800, Math.round(w)), c = document.createElement('canvas'); c.width = W; c.height = Math.round(W / r); c.getContext('2d').drawImage(im, (im.width - w) / 2, (im.height - h) / 2, w, h, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.84); };
      const fachada = await corta(ft('Fachada'), prop('#fefefc')), perspectiva = await corta(ft('Perspectiva da frente') || ft('Vista aérea'), prop('#fefefd'));
      if (!fachada && !perspectiva) return;
      const { error } = await sb.from('projetos_fotos3d').upsert({ pedido_id: id, fachada, perspectiva }, { onConflict: 'pedido_id' }); // a chave o banco grava sozinho if (error) console.warn('fotos do 3D', error.message);
    } catch (e) { console.warn('fotos do 3D', e); }
  }
  function fotos3dIni(id, box, g, folhaPronta) {
    if ((g.revisao && COMOCLI) || $('#f3d')) return;
    box.insertAdjacentHTML('afterend', `<div id="f3d" style="margin-top:14px"><p style="margin:0 0 8px;font-weight:600">Fotos do 3D da sua casa</p><div class="prev livre pre"><figure><p class="peq">Tirando as fotos do 3D…</p><figcaption>Fotos do 3D</figcaption></figure></div></div>`);
    const sec = $('#f3d'), marca = !!$('#pagar'), temFolha = (g.folhas || []).some(f => temCaixas(f));
    let folhaOk = folhaPronta;
    const marcar = fotos => Promise.all(fotos.map(async f => ({ t: f.titulo, u: marca ? await marcarFoto(f.url) : f.url })));
    const naFolha = async its => { if (folhaOk || !temFolha) return; folhaOk = true; try { await folhaComFotos(box, g, its); } catch (e) { console.error('folha com fotos', e); } };
    const mostra = async fotos => { const its = await marcar(fotos);
      sec.querySelector('.prev').innerHTML = its.map(i => `<figure><a data-zoom href="${i.u}"><img alt="${esc(i.t)}" src="${i.u}" draggable="false"></a><figcaption>${esc(i.t)}</figcaption></figure>`).join('');
      await naFolha(its); };
    const falhou = msg => { const q = sec.querySelector('.peq'); if (q) q.textContent = msg; if (!folhaOk && temFolha) { folhaOk = true; folhaComFotos(box, g, 'volta').catch(() => { }); } };
    const ch = 'f3d:' + id + ':50'; try { const c = sessionStorage.getItem(ch); if (c) return mostra(JSON.parse(c)); } catch (e) { }
    const abrir = () => {
      const fr = document.createElement('iframe'); fr.src = 'passeio.html?p=' + encodeURIComponent(id) + '&fotos=1&v=50'; fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
      // na tela (quase invisível): fora da tela o celular para de desenhar o 3D
      fr.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:500px;border:0;opacity:0.01;pointer-events:none;z-index:-1'; document.body.appendChild(fr);
      const fim = () => { window.removeEventListener('message', ouve); fr.remove(); clearTimeout(to); };
      const ouve = async e => { if (e.origin !== location.origin || e.source !== fr.contentWindow || !e.data || e.data.tipo !== 'fotos3d') return;
        if (e.data.parcial) { if (e.data.fotos?.length) naFolha(await marcar(e.data.fotos)); return; } // fachada e perspectiva chegam antes das outras
        fim();
        if (!e.data.fotos || !e.data.fotos.length) return falhou('Não consegui tirar as fotos do 3D agora. Toque em Visualizar casa 3D para ver a casa.');
        try { sessionStorage.setItem(ch, JSON.stringify(e.data.fotos)); } catch (x) { } mostra(e.data.fotos); guardaFotos(id, g, e.data.fotos); };
      window.addEventListener('message', ouve);
      const to = setTimeout(() => { fim(); falhou('As fotos do 3D demoraram. Toque em Visualizar casa 3D para ver a casa.'); }, 90000);
    };
    // folha já com as fotos guardadas: a galeria só abre o 3D quando a pessoa chega nela (economiza bateria e internet)
    if (folhaPronta && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); abrir(); } }, { rootMargin: '300px' }); io.observe(sec); }
    else abrir();
  }
  // 3D realista pelo Gemini (teste do dono, pedido do Eng. Willian em 16/12/2026). O servidor desenha só a geometria do 3D (sem nome,
  // CPF ou endereço), aqui vira PNG e o Gemini devolve a mesma casa com cara de foto. O cliente ainda não vê esta caixa.
  const R3D_LIGADO = false;
  async function r3dIni(id) {
    // 22/12/2026 (Eng. Willian: "não tá dando certo, fala que o Gemini limitou"): fica escondido até ele trazer uma chave paga
    if (!R3D_LIGADO) return;
    if (!(await souAdm()) || COMOCLI === id || $('#r3d')) return;
    const box = $('#projcf'); if (!box) return;
    box.insertAdjacentHTML('afterend', `<section class="cx" id="r3d" style="margin-top:14px"><h2 style="margin-top:0">3D realista (teste, só você vê)</h2>
<p class="mut peq" style="margin:0 0 10px">O Gemini transforma o 3D desenhado deste pedido numa imagem com cara de foto, mantendo portas, janelas e volumes. Usa a chave grátis do Gemini. O cliente ainda não vê.</p>
<div class="bts2"><button class="bt bt-p" data-r3d="${esc(id)}">Gerar 3D realista</button></div><div class="r3dout" style="margin-top:12px"></div></section>`);
    try { const { data } = await sb.functions.invoke('render-3d', { body: { pedido: id, acao: 'ultimo' } }); if (data?.ultimo?.img) r3dMostra(data.ultimo.img, `Último gerado (${esc(data.ultimo.modelo || 'Gemini')})`); } catch { }
  }
  function r3dMostra(img, legenda) {
    const o = $('#r3d .r3dout'); if (o) o.innerHTML = `<figure style="margin:0"><a data-zoom href="${img}"><img alt="3D realista" src="${img}" style="width:100%;border-radius:8px" draggable="false"></a><figcaption class="mut peq">${legenda}</figcaption></figure>`;
  }
  async function r3dGerar(id, t) {
    const o = $('#r3d .r3dout'); t.disabled = true; t.textContent = 'Desenhando o 3D…';
    try {
      const { data: s } = await sb.functions.invoke('render-3d', { body: { pedido: id, acao: 'svg' } });
      if (!s?.svg) throw new Error(s?.error || 'Não consegui desenhar o 3D.');
      const url = URL.createObjectURL(new Blob([s.svg], { type: 'image/svg+xml' })); let png;
      try { const im = new Image(); im.src = url; await im.decode(); const W = 1600, H = Math.round(W * 594 / 841), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); png = cv.toDataURL('image/png'); } finally { URL.revokeObjectURL(url); }
      if (o) o.innerHTML = `<figure style="margin:0"><img alt="3D desenhado" src="${png}" style="width:100%;border-radius:8px;opacity:.55"><figcaption class="mut peq">O Gemini está fazendo a foto a partir deste desenho. Pode levar até 1 minuto.</figcaption></figure>`;
      t.textContent = 'Gemini trabalhando…';
      const { data, error } = await sb.functions.invoke('render-3d', { body: { pedido: id, acao: 'foto', png, simples: !!s.simples } });
      if (data?.img) { r3dMostra(data.img, `Feito agora pelo ${esc(data.modelo || 'Gemini')} em ${Math.round((data.ms || 0) / 1000)} s`); t.textContent = 'Gerar outro'; t.disabled = false; return; }
      let msg = data?.error; if (!msg && error?.context) { try { msg = (await error.context.json())?.error; } catch { } }
      throw new Error(msg || 'O Gemini não devolveu a imagem agora.');
    } catch (x) { if (o) o.insertAdjacentHTML('beforeend', `<div class="alerta" style="margin-top:10px">${esc(x?.message || 'Não consegui agora.')}</div>`); t.disabled = false; t.textContent = 'Tentar de novo'; }
  }
  // ---------- parte 4: compra do projeto automático; o PDF e o DXF sem marca saem do servidor (projeto-final) só com pagamento confirmado ----------
  // 17/12/2026: o preço (R$ 1.300 desde 25/12) é só o projeto; com ART o cliente conversa com o engenheiro (WhatsApp já com o número do pedido)
  const artTxt = p => `Olá, vi o projeto do pedido ${numPed(p.id)}${p.dados?.area_casa ? ' (casa de ' + br(+p.dados.area_casa) + ' m²)' : ''} e quero um orçamento de responsabilidade técnica.`;
  // 25/12/2026 (Eng. Willian: aviso embaixo do Pix "com a corzinha melhor", curto e direto): a compra é só o projeto, sem ART;
  // 25/12/2026 (Eng. Willian: sem "É de Goiás", "Precisa de RT? Consulte o engenheiro Will", mais resumido): ART por orçamento.
  // Mesmo aviso nos pedidos e na loja.
  // 25/12/2026 (Eng. Willian aprovou: "responsabilidade técnica da obra, cobrada à parte", sem nota de ART vendida).
  const avisoArt = (arqs, zap, pago, outra) => `<div class="art-av" role="note"><p class="art-t">${IAV}${pago ? 'O valor pago é só do projeto arquitetônico.' : 'O valor acima é só do projeto arquitetônico.'}</p><ul>
<li>${pago ? 'Você recebeu' : 'Você recebe na hora'}: ${arqs}.</li>
<li>Não inclui ART nem acompanhamento de obra.</li>
<li>Para aprovar e construir, um engenheiro ou arquiteto analisa o projeto. Se ele assumir a obra, a responsabilidade técnica é contratada e cobrada à parte.</li>
<li>${outra ? 'Feito a partir do seu rascunho. Precisa seguir o código de obras do seu município? A gente adapta o projeto. Fale com o Eng. Willian.' : 'Feito no padrão da Prefeitura de Rio Verde (GO). Sua cidade é outra? A gente adapta o projeto ao código de obras do seu município. Fale com o Eng. Willian.'}</li>
<li>Quer contratar o Eng. Willian para assumir a obra? Peça um orçamento.</li></ul>
${zap ? `<a class="bt bt-z bt-w" target="_blank" rel="noopener" href="${esc(zap)}">${IZ}Pedir orçamento de responsabilidade técnica</a>` : ''}</div>`;
  const artHtml = (p, c, arqs, pago) => avisoArt(arqs, c?.whatsapp ? zapUrl(c.whatsapp, artTxt(p)) : '', pago, !!p.dados?.cidade && !/rio\s*verde/i.test(String(p.dados.cidade)));
  function compraHtml(p, c, msg, valor) {
    const zapic = c?.whatsapp ? `<a class="bt bt-z zapic" target="_blank" rel="noopener" aria-label="WhatsApp do engenheiro" href="${esc(zapUrl(c.whatsapp, msg))}">${IZ}</a>` : '<span></span>';
    if (p.pago_em) return `<section class="cx"><h2>Pagamento confirmado</h2><p class="mut peq" style="margin:0">Baixe os arquivos sem marca d'água. Eles ficam aqui na sua conta.</p>
<div class="down"><button class="bt bt-p" data-final="pdf">${IBX}Baixar projeto (PDF)</button>${zapic}</div>
<button class="bt bt-w" data-final="dxf">${IBX}Arquivos do AutoCAD (DXF)</button>
${artHtml(p, c, 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo do AutoCAD (DXF) para editar', true)}</section>`;
    return `<section class="cx" id="pagar"><h2>Gostou? Baixe o seu projeto</h2><div class="preco"><b>${brl(valor)}</b><span class="mut">Só o projeto, sem ART: PDF padrão prefeitura (folha única A1), fachada e 3D humanizados, planta humanizada com as opções de leiaute e arquivo do AutoCAD, sem marca d'água.</span></div>
<div class="down"><button class="bt bt-lock" disabled>${ICAD}Download libera após o pagamento</button>${zapic}</div>
<div class="bts2"><button class="bt bt-p" data-pagar="pix">Pagar com Pix</button><button class="bt" data-pagar="cartao">Pagar com cartão</button></div>
<div id="pix"></div><div id="admfinal"></div>
${artHtml(p, c, 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo do AutoCAD (DXF) para editar')}</section>`;
  }
  async function admFinal() {
    try { const { data } = await sb.rpc('is_admin'); const el = $('#admfinal'); if (data === true && el && !COMOCLI) el.innerHTML = `<p class="mut peq" style="margin:12px 0 6px">Você é o engenheiro: pode baixar sem pagar para conferir.</p><div class="bts2"><button class="bt" data-final="pdf">${IBX}PDF sem marca</button><button class="bt" data-final="dxf">${IBX}DXF</button></div>`; } catch { }
  }
  async function baixarFinal(tipo, btn) {
    const id = pedidoDaTela(); if (!id) return;
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando…';
    try {
      const { data, error } = await sb.functions.invoke('projeto-final', { body: { pedido: id, tipo } });
      if (error) { let m = ''; try { m = (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui gerar agora. Tente de novo.'); }
      if (!(data instanceof Blob) || !data.size) throw new Error(data?.error || 'Não consegui gerar agora. Tente de novo.');
      const { data: pp } = await sb.from('projetos_pedidos').select('dados').eq('id', id).maybeSingle();
      const base = 'PROJETO_' + String(pp?.dados?.proprietario || numPed(id)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 40);
      baixar(new Blob([data], { type: tipo === 'pdf' ? 'application/pdf' : 'application/zip' }), base + (tipo === 'pdf' ? '.pdf' : '_DXF.zip'));
    } catch (x) { aviso(x.message || 'Não consegui baixar.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }
  async function preProjeto(pedir) { // { pedido: id } ou { exemplo: lote }; o desenho sai do servidor (projeto-gera)
    const box = $('#preproj figure'); if (!box) return;
    try {
      const { data } = await sb.functions.invoke('projeto-gera', { body: pedir }); const svg = data?.pre; if (!svg) throw 0;
      if (!box.isConnected) return;
      box.querySelector('.peq')?.remove(); box.insertAdjacentHTML('afterbegin', svg); box.dataset.svg = '1';
      if (data.lote) { // recorte da implantação, maior, antes da folha inteira
        const fig = document.createElement('figure'); fig.dataset.svg = '1';
        fig.innerHTML = svg.replace('viewBox="0 0 841 594"', 'viewBox="35 12 600 410"') + '<figcaption>Implantação do seu lote</figcaption>';
        box.parentNode.insertBefore(fig, box);
      }
    } catch { const q = box.querySelector('.peq'); if (q) q.textContent = 'Não consegui montar o pré-projeto agora. Atualize a página.'; }
  }

  // foto(s) do rascunho do cliente, só para o engenheiro logado (a tabela projetos_fotos só abre para o admin e para o dono do pedido)
  async function verRascunho(id, btn) {
    const box = $('#rascbox'); if (!box) return;
    if (box.dataset.ok) { box.hidden = !box.hidden; btn.textContent = box.hidden ? 'Ver rascunho' : 'Esconder'; return; }
    btn.disabled = true; btn.textContent = 'Abrindo…';
    try {
      const { data, error } = await sb.from('projetos_fotos').select('id,img').eq('pedido_id', id).order('criado_em').limit(4);
      if (error) throw error;
      const fotos = (data || []).filter(f => /^data:image\/(jpeg|png|webp);base64,/.test(String(f.img || '')));
      box.innerHTML = fotos.length ? fotos.map((f, i) => `<a href="${esc(f.img)}" data-zoom><img src="${esc(f.img)}" alt="Rascunho ${i + 1} do cliente"></a>`).join('') : '<p class="mut peq">O cliente não mandou foto.</p>';
      box.dataset.ok = '1'; btn.textContent = 'Esconder';
    } catch { aviso('Não consegui abrir a foto agora.'); btn.textContent = 'Ver rascunho'; }
    finally { btn.disabled = false; }
  }

  // exemplo aberto: o que o cliente recebe na hora (lote 12 x 30)
  rotas.exemplo = async b => {
    const Lx = (b && lerTerreno(decodeURIComponent(b))) || { fr: 12, fu: 12, e: 30, d: 30, area: 360 };
    const d = { testada: Lx.fr, fundo: Lx.fu, lado_esq: Lx.e, lado_dir: Lx.d, area_lote: Lx.area, garagem: 'descoberta', proprietario: 'Seu nome', rua: 'Rua do seu lote', quadra: '10', lote: '05', bairro: 'Seu bairro', conf_esq: 'Lote 04', conf_dir: 'Lote 06', conf_fundo: 'Lote 12', calcada: 2.5, tipo: 'terrea' };
    _pos.push(() => preProjeto({ exemplo: { fr: Lx.fr, fu: Lx.fu, e: Lx.e, d: Lx.d, area: Lx.area } }));
    return `<div class="form-top"><h1>Exemplo de pré-projeto</h1><a href="#/">Voltar</a></div>
<p class="mut" style="margin:0 0 12px">É isto que aparece na hora em que você envia o rascunho, já com as medidas do seu lote. Toque na folha para ampliar.</p>
<section class="cx"><div class="prev pre" id="preproj"><figure><p class="peq">Montando…</p><figcaption>Folha A1 · pré-projeto de exemplo</figcaption></figure></div></section>
${normaBox(Lx)}
<a class="bt bt-p bt-ver bt-w" href="#/novo">Começar meu projeto<svg class="seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`;
  };


  // ---------- organização da página do pedido (21/12/2026): o principal em cima, o resto recolhido em "Ver mais"
  function verMais(raiz) {
    if (!raiz) return;
    const grupos = [...raiz.querySelectorAll('ul:not([data-vm])')].map(u => [u, [...u.children], 3]).concat([...raiz.querySelectorAll('.cor:not([data-vm])')].map(c => [c, [...c.children], 2]), [...raiz.querySelectorAll('.lei-res:not([data-vm])')].map(c => [c, [...c.children], 6]));
    for (const [el, itens, n] of grupos) {
      el.dataset.vm = '1'; if (itens.length <= n + 1) continue;
      const extras = itens.slice(n); extras.forEach(i => i.classList.add('vm-esc'));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lk vm'; const txt = () => b.textContent = b.dataset.aberto ? 'Ver menos' : `Ver mais (${extras.length})`; txt();
      b.onclick = () => { b.dataset.aberto = b.dataset.aberto ? '' : '1'; extras.forEach(i => i.classList.toggle('vm-esc', !b.dataset.aberto)); txt(); };
      el.after(b);
    }
  }
  function sanfona(sec, titulo) {
    if (!sec || sec.closest('details.sanfona')) return;
    const h = sec.querySelector(':scope > h2, :scope > .form-top > h2'); const t = titulo || h?.textContent?.trim(); if (!t) return;
    const d = document.createElement('details'); d.className = 'sanfona'; if (sec.id) d.dataset.de = sec.id; d.hidden = sec.hidden;
    const sm = document.createElement('summary'); sm.textContent = t; d.appendChild(sm);
    sec.before(d); d.appendChild(sec); if (h && h.parentElement === sec) h.remove(); sec.hidden = false;
  }
  function organizaPedido() {
    const app = document.querySelector('main'); if (!app) return;
    const secs = [...app.children].filter(e => e.matches('section.cx'));
    const cab = secs.find(e => e.querySelector('.status'));
    const prin = [document.getElementById('projc'), document.getElementById('prev')?.closest('section'), document.getElementById('okbox'), document.getElementById('pagar'),
      secs.find(e => e.querySelector('[data-final],[data-baixa]'))].filter((e, i, a) => e && a.indexOf(e) === i);
    let ref = cab; for (const e of prin) { if (ref) { ref.after(e); ref = e; } }
    for (const e of secs) {
      if (e === cab || prin.includes(e) || e.classList.contains('vcli') || e.id === 'rascadm' || e.id === 'excluir' || e.id === 'dxfvolta') continue;
      if (e.id === 'leitura' && (e.hidden || e.querySelector('.lei-load, #leiform'))) continue;
      if (e.id === 'norma') { sanfona(e, 'O que ajustamos pela lei de Rio Verde'); continue; }
      sanfona(e);
    }
    verMais(app);
  }
  // ---------- pedido ----------
  rotas.p = async id => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return '<div class="cx vazio"><p>Projeto não encontrado.</p></div>';
    const u = await exigeConta('#/p/' + id); if (!u) return null;
    const { data: p } = await sb.from('projetos_pedidos').select('id,uid,status,dados,obs,correcoes,previa,valor_cents,pago_em,projeto_id,criado_em,liberado_em,revisao').eq('id', id).maybeSingle();
    if (!p) return '<div class="cx vazio"><h2>Projeto não encontrado</h2><p class="mut">Confira se entrou com a mesma conta que enviou o rascunho.</p><a class="bt" href="#/meus">Meus projetos</a></div>';
    const [c, admReal] = await Promise.all([cfg(), souAdm()]), adm = admReal && COMOCLI !== p.id, d = p.dados || {}, ped = numPed(p.id), valor = VALOR;
    const vcli = admReal && COMOCLI === p.id ? `<section class="cx vcli"><b>Você está vendo como o cliente vê.</b><button class="bt" data-vcli="0">Voltar para a minha tela</button></section>` : '';
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd ' + d.quadra : '', d.lote ? 'Lt ' + d.lote : '', d.bairro].filter(Boolean).join(', ');
    const fase = p.pago_em ? 4 : (p.status === 'pronto' || (p.status !== 'ajuste' && temCompleto(d))) ? 3 : p.status === 'ajuste' ? 1 : 2;
    const msg = `Olá! Sou ${d.proprietario || ''}, pedido ${ped} do projeto arquitetônico. Tenho uma dúvida:`;
    const cab = `<section class="cx"><div class="form-top" style="margin:0"><h1 style="font-size:1.35rem">${pedNome(p.id, d)}</h1>${selo(p)}</div>
<div class="status">${['Recebido', 'Pré-projeto', 'Prévia completa', 'Liberado'].map((t, i) => `<div class="${i < fase ? 'on' : ''}">${t}</div>`).join('')}</div>
<div class="dados"><div>Proprietário<b>${esc(d.proprietario || '-')}</b></div><div>CPF<b>${esc(cpfMask(d.cpf) || '-')}</b></div><div>Lote<b>${esc(d.lote_txt || '-')}</b></div><div>Endereço<b>${esc(end || '-')}</b></div><div>Cidade<b>${esc(d.cidade_uf || 'Rio Verde - GO')}</b></div></div></section>`;
    let corpo = '';
    if (p.status === 'ajuste') corpo = `<section class="cx"><h2>Falta uma informação</h2><p>${esc(p.obs || 'O engenheiro vai falar com você pelo WhatsApp.')}</p>${zapBtn(c, msg, 'Responder no WhatsApp')}</section>`;
    else if (p.status !== 'pronto') {
      const auto = temCompleto(d), ver = auto; // 14/12/2026 (escolha do Willian): o cliente vê, paga e baixa na hora, sem esperar o OK
      corpo = leituraHtml(d, adm) + (d.leitura_ok ? normaPedHtml() : '') + esperando(p, c, d, msg, adm) + (ver ? (adm && !p.pago_em ? okHtml(p) : compraHtml(p, c, msg, valor)) : '');
      _pos.push(() => ver ? completoIni(p.id, d) : preProjeto({ pedido: p.id })); if (!p.pago_em) _pos.push(() => leituraIni(p));
      if (ver && !p.pago_em && !admReal) _pos.push(() => vigiar(p.id));
    }
    else {
      const cor = Array.isArray(p.correcoes) ? p.correcoes : [], ims = p.previa?.imagens || [];
      const notas = cor.length ? `<section class="cx"><h2>O que ajustamos no seu rascunho</h2><p class="mut peq" style="margin:0 0 10px">Pela lei de Rio Verde. Você não precisa desenhar de novo.</p><div class="cor">${cor.map(n => `<article><h3>${esc(n.titulo)}</h3>${n.antes ? `<p><b>No rascunho:</b> ${esc(n.antes)}</p>` : ''}${n.depois ? `<p><b>No projeto:</b> ${esc(n.depois)}</p>` : ''}${n.porque ? `<p><b>Por quê:</b> ${esc(n.porque)}</p>` : ''}${n.norma ? `<p class="nm">${esc(n.norma)}</p>` : ''}</article>`).join('')}</div></section>`
        : '<section class="cx"><h2>Seu rascunho já respeitava a norma</h2><p class="mut peq" style="margin:0">Não precisamos mudar nada importante.</p></section>';
      const prev = ims.length ? `<section class="cx"><h2>${p.pago_em ? 'Seu projeto' : 'Prévia do projeto'}</h2><div class="prev${p.pago_em ? ' livre' : ''}" id="prev">${ims.map((im, i) => `<figure data-i="${i}"><p class="peq">Carregando…</p><figcaption>${esc(im.titulo || 'Folha')}</figcaption></figure>`).join('')}</div>
${p.pago_em ? '' : '<p class="mut peq">Prévia com marca d\'água e em tamanho menor. O arquivo completo, sem marca, libera depois do pagamento.</p>'}</section>` : '';
      const zapic = c.whatsapp ? `<a class="bt bt-z zapic" target="_blank" rel="noopener" aria-label="WhatsApp do engenheiro" href="${esc(zapUrl(c.whatsapp, msg))}">${IZ}</a>` : '<span></span>';
      const pagar = p.pago_em ? `<section class="cx"><h2>Pagamento confirmado</h2><p class="mut peq" style="margin:0">Baixe os arquivos. Eles ficam guardados aqui na sua conta.</p>
<div class="down"><button class="bt bt-p" data-baixa="pdf">${IBX}Baixar projeto (PDF)</button>${zapic}</div>
<div class="bts2"><button class="bt" data-baixa="dwg">${IBX}DWG (AutoCAD)</button><button class="bt" data-baixa="dxf">${IBX}DXF</button></div>
${artHtml(p, c, 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo DWG para editar', true)}</section>`
        : `<section class="cx" id="pagar"><h2>Gostou? Baixe o seu projeto</h2><div class="preco"><b>${brl(valor)}</b><span class="mut">Só o projeto, sem ART: PDF padrão prefeitura e DWG do AutoCAD.</span></div>
<div class="down"><button class="bt bt-lock" disabled>${ICAD}Download libera após o pagamento</button>${zapic}</div>
<div class="bts2"><button class="bt bt-p" data-pagar="pix">Pagar com Pix</button><button class="bt" data-pagar="cartao">Pagar com cartão</button></div>
<div id="pix"></div>
${artHtml(p, c, 'PDF com a folha da prefeitura, fachada e 3D, e o arquivo DWG para editar')}</section>`;
      corpo = notas + prev + pagar;
      _pos.push(() => mostrarPrevia(p));
      if (!p.pago_em) _pos.push(() => vigiar(p.id));
    }
    // só o engenheiro (admin): botão para ver a foto do rascunho que o cliente mandou (conferir se não é brincadeira)
    const rasc = adm ? `<section class="cx" id="rascadm"><div class="form-top" style="margin:0"><h2>Rascunho do cliente</h2><button class="bt bt-sm" data-rasc="${esc(p.id)}">Ver rascunho</button></div><div id="rascbox" class="rasc-fotos"></div></section>` : '';
    _pos.unshift(organizaPedido);
    // 21/12/2026 (Eng. Willian: "lá no final, esteja o botão também de excluir projeto ... Eu excluo pessoalmente"): só o dono vê;
    // apaga só este pedido (com as fotos e o 3D dele), depois de confirmar
    const excl = adm ? `<section class="cx" id="excluir"><h2>Excluir projeto</h2><p class="mut peq" style="margin:0 0 10px">Apaga só este pedido do site, com o rascunho e as fotos dele. Não tem como desfazer.</p><button class="bt" style="background:#b42318;color:#fff;border-color:#b42318" data-excluir="${esc(p.id)}" data-pago="${p.pago_em ? 1 : 0}">Excluir projeto</button></section>` : '';
    // 22/12/2026 (Eng. Willian: "baixar, arrumar a planta no AutoCAD, anexar de novo e o site gerar de novo de forma certa"): só o dono vê
    const dxfv = adm ? `<section class="cx" id="dxfvolta"><h2>Anexar planta corrigida (DXF)</h2><p class="mut peq" style="margin:0 0 10px">Baixe o DXF, arrume a planta no AutoCAD sem tirar ela do lugar na folha, deixe o nome de cada cômodo escrito dentro dele e salve como DXF (Salvar como &gt; DXF). O site lê as paredes, as portas e as janelas e gera a folha, a fachada e o 3D de novo.</p><label class="bt" style="cursor:pointer">Escolher o DXF corrigido<input type="file" accept=".dxf" data-dxfvolta="${esc(p.id)}" style="display:none"></label><p class="mut peq" id="dxfmsg" style="margin:8px 0 0"></p></section>` : '';
    return vcli + cab + rasc + corpo + dxfv + excl + '<p><a href="#/meus">Meus projetos</a></p>';
  };
  function vigiar(id) {
    if (vigia) clearInterval(vigia); let n = 0;
    vigia = setInterval(async () => {
      if (!location.hash.includes(id) || ++n > 400) { clearInterval(vigia); vigia = null; return; }
      if (n % 2 && !$('#pix')?.childElementCount) return;
      try { const { data } = await sb.from('projetos_pedidos').select('pago_em').eq('id', id).maybeSingle(); if (data?.pago_em) { clearInterval(vigia); vigia = null; aviso('Pagamento confirmado! Pode baixar o seu projeto.'); render(); } } catch { }
    }, 5000);
  }
  const pedidoDaTela = () => (location.hash.match(/#\/p\/([0-9a-f-]{36})/i) || [])[1];
  async function pagar(modo, btn) {
    const id = pedidoDaTela(); if (!id) return;
    const txt = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…';
    try {
      const volta = location.origin + location.pathname + '#/p/' + id;
      const { data, error } = await sb.functions.invoke('mp-projeto', { body: { pedido: id, modo, volta } });
      if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui agora. Tente de novo.'); }
      if (data.pago) return render();
      if (data.url) { location.href = data.url; return; }
      $('#pix').innerHTML = `<div class="pix"><h2>Pix de ${brl(data.total)}</h2>${data.qr ? `<img alt="QR Code do Pix" src="data:image/png;base64,${data.qr}">` : ''}
<p class="mut peq">Abra o app do seu banco, escolha Pix copia e cola e cole o código. Vale por 30 minutos. A liberação é automática.</p>
<textarea readonly rows="3">${esc(data.codigo)}</textarea><button class="bt bt-w" data-copia>Copiar código Pix</button></div>`;
      vigiar(id);
    } catch (x) { aviso(x.message); }
    finally { btn.disabled = false; btn.textContent = txt; }
  }
  async function baixarArq(tipo, btn) {
    const id = pedidoDaTela(); if (!id) return;
    const txt = btn.innerHTML; btn.disabled = true; btn.textContent = 'Baixando…';
    try {
      const { data: p } = await sb.from('projetos_pedidos').select('projeto_id,dados').eq('id', id).maybeSingle();
      const { data: a, error } = await sb.from('projetos_arq').select('arquivo,dxf,dwg,chave,nome').eq('id', p?.projeto_id || '-').maybeSingle();
      if (error || !a) throw new Error('Arquivo ainda não liberado. Se você acabou de pagar, espere um minuto e tente de novo.');
      const arq = tipo === 'pdf' ? a.arquivo : tipo === 'dwg' ? a.dwg : a.dxf;
      if (!arq) throw new Error(tipo === 'dwg' ? 'O DWG deste projeto vai pelo WhatsApp. Fale com o engenheiro.' : 'Arquivo não encontrado.');
      const b = await abrirBin(arq, a.chave);
      const base = 'PROJETO_' + String(p?.dados?.proprietario || numPed(id)).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 40);
      const tipos = { pdf: ['application/pdf', '.pdf'], dwg: ['application/zip', '.zip'], dxf: ['application/dxf', '.dxf'] };
      baixar(new Blob([b], { type: tipos[tipo][0] }), base + tipos[tipo][1]);
    } catch (x) { aviso(x.message || 'Não consegui baixar.'); }
    finally { btn.disabled = false; btn.innerHTML = txt; }
  }

  // ---------- cliques ----------
  document.addEventListener('click', async ev => {
    const fz = ev.target.closest && ev.target.closest('#preproj figure[data-svg]');
    if (fz) { const z = document.createElement('div'); z.className = 'zoom zsvg'; z.innerHTML = fz.querySelector('svg').outerHTML; const sv = z.querySelector('svg'); sv.removeAttribute('width'); sv.removeAttribute('height'); sv.style.cssText = 'width:min(2200px,240vw);height:auto;background:#fff;border-radius:10px;flex:none'; z.onclick = () => z.remove(); document.body.appendChild(z); return; }
    const t = ev.target.closest && ev.target.closest('[data-excluir],[data-r3d],[data-vcli],[data-rasc],[data-liberar],[data-lote],[data-vpdf],[data-ir],[data-ok],[data-ljpagar],[data-ljbaixa],[data-ljdxf],[data-lei],[data-cad],[data-tira],[data-zoom],[data-nav],[data-pagar],[data-baixa],[data-final],[data-copia],[data-sair],[data-esqueci],#tema');
    if (!t) return;
    if (t.id === 'tema') {
      const escuro = getComputedStyle(document.documentElement).colorScheme.includes('dark');
      const novo = escuro ? 'claro' : 'escuro', troca = () => { document.documentElement.dataset.tema = novo; };
      // troca com um esmaecer suave (o cabeçalho e o destaque ficam iguais nos dois temas)
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(troca); else troca();
      try { localStorage.setItem('paTema', novo); } catch { } return;
    }
    if (t.dataset.nav) { ev.preventDefault(); if (location.hash.replace(/^#\/?/, '') === '') { $('#' + t.dataset.nav)?.scrollIntoView({ behavior: 'smooth' }); } else { _rolarPara = t.dataset.nav; location.hash = '#/'; } return; }
    if (t.dataset.zoom != null) { ev.preventDefault(); const z = document.createElement('div'); const h = t.getAttribute('href'), fl = /^blob:/.test(h) || t.dataset.zoom === 'folha'; z.className = fl ? 'zoom zsvg zfl' : 'zoom'; z.innerHTML = `<img src="${esc(h)}" alt="${fl ? 'Folha do projeto ampliada' : 'Modelo de rascunho ampliado'}">`; z.onclick = () => z.remove(); document.body.appendChild(z); return; }
    if (t.dataset.r3d) { ev.preventDefault(); return r3dGerar(t.dataset.r3d, t); }
    if (t.dataset.ljpagar) { ev.preventDefault(); return lojaPagar(t.dataset.ljpagar, t); }
    if (t.dataset.ljbaixa) { ev.preventDefault(); return lojaBaixar(t.dataset.ljbaixa, t); }
    if (t.dataset.ljdxf) { ev.preventDefault(); return lojaDxf(t.dataset.ljdxf, t); }
    if (t.dataset.rasc) { ev.preventDefault(); return verRascunho(t.dataset.rasc, t); }
    if (t.dataset.lote && t.dataset.ped) { ev.preventDefault(); t.disabled = true; t.textContent = 'Salvando…'; try { const { data } = await sb.functions.invoke('ler-rascunho', { body: { pedido: t.dataset.ped, acao: 'lote', escolha: t.dataset.lote } }); if (!data?.ok) throw 0; aviso('Medida do lote salva. Desenhando o projeto.'); await render(); } catch { aviso('Não consegui salvar agora. Tente de novo.'); t.disabled = false; t.textContent = 'Tentar de novo'; } return; }
    if (t.dataset.excluir) { ev.preventDefault(); const id = t.dataset.excluir, ped = numPed(id);
      const txt = `Tem certeza que quer excluir o pedido ${ped}?` + (t.dataset.pago === '1' ? ' Este pedido JÁ FOI PAGO.' : '') + ' Isso apaga o pedido, o rascunho e as fotos, e não tem como desfazer.';
      if (!confirm(txt)) return;
      t.disabled = true; t.textContent = 'Excluindo…';
      try { const { data, error } = await sb.from('projetos_pedidos').delete().eq('id', id).select('id'); if (error || !data || !data.length) throw error || new Error('nada');
        aviso(`Pedido ${ped} excluído.`); location.hash = '#/admin'; }
      catch (x) { console.error(x); t.disabled = false; t.textContent = 'Excluir projeto'; aviso('Não consegui excluir agora. Tente de novo.'); }
      return; }
    if (t.dataset.liberar) { ev.preventDefault(); t.disabled = true; t.textContent = 'Liberando…'; try { const { data } = await sb.functions.invoke('projeto-gera', { body: { pedido: t.dataset.liberar, liberar: true } }); if (!data?.ok) throw 0; aviso('Liberado. O cliente já vê o projeto.'); await render(); } catch { aviso('Não consegui liberar agora.'); t.disabled = false; t.textContent = 'Liberar para o cliente assim mesmo'; } return; }
    if (t.dataset.vcli != null) { ev.preventDefault(); COMOCLI = t.dataset.vcli === '1' ? pedidoDaTela() : false; await render(); scrollTo(0, 0); return; }
    if (t.dataset.vpdf != null) { ev.preventDefault(); return pdfMarca(t); }
    if (t.dataset.ir) { ev.preventDefault(); const el = $('#' + t.dataset.ir); if (el) { el.hidden = false; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    if (t.dataset.ok) { ev.preventDefault(); return okAcao(t); }
    if (t.dataset.lei) { ev.preventDefault(); return leituraAcao(t); }
    if (t.dataset.cad) { ev.preventDefault(); return abrirCad(t.dataset.cad); }
    if (t.dataset.tira != null) { FOTOS.splice(+t.dataset.tira, 1); return fotosTela(); }
    if (t.dataset.pagar) { ev.preventDefault(); return pagar(t.dataset.pagar, t); }
    if (t.dataset.baixa) { ev.preventDefault(); return baixarArq(t.dataset.baixa, t); }
    if (t.dataset.final) { ev.preventDefault(); return baixarFinal(t.dataset.final, t); }
    if (t.dataset.copia != null) { const ta = t.parentNode.querySelector('textarea'); try { await navigator.clipboard.writeText(ta.value); aviso('Código Pix copiado. Cole no app do seu banco.'); } catch { ta.select(); document.execCommand('copy'); aviso('Código copiado.'); } return; }
    if (t.dataset.sair != null) { await sb.auth.signOut(); aviso('Você saiu.'); location.hash = '#/'; return render(); }
    if (t.dataset.esqueci != null) {
      const email = ($('#faut')?.elements.email.value || '').trim(); if (!email) return aviso('Digite seu e-mail acima e toque de novo.');
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      aviso(error ? 'Não consegui mandar agora. Tente em alguns minutos.' : 'Mandamos um link para o seu e-mail. Abra e crie a senha nova.');
    }
  });

  // botão flutuante do WhatsApp (fora do formulário)
  function zapFlut() {
    let a = $('.zap-flut');
    const mostra = CFG?.whatsapp && !/^#\/(novo|p\/)/.test(location.hash);
    if (!mostra) { a?.remove(); return; }
    if (!a) { a = document.createElement('a'); a.className = 'zap-flut'; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'WhatsApp do engenheiro'); a.innerHTML = IZ; document.body.appendChild(a); }
    a.href = zapUrl(CFG.whatsapp, 'Olá! Tenho uma dúvida sobre o projeto arquitetônico.');
  }
  window.addEventListener('hashchange', zapFlut);
  // contador de visitas do painel do dono: uma pessoa por aparelho por dia (o aparelho do dono não conta)
  (function contaVisita() {
    try {
      if (localStorage.getItem('paDono') || /bot|crawl|spider|preview/i.test(navigator.userAgent)) return;
      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), nova = localStorage.getItem('paVis') !== hoje;
      localStorage.setItem('paVis', hoje); sb.rpc('contar_visita', { nova }).then(() => { }, () => { });
    } catch { }
  })();
  rodape(); render().then(() => cfg(true)).then(zapFlut);
})();
