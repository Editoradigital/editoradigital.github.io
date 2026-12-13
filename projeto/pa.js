// Site "Projeto Arquitetônico": pedido público de projeto padrão Prefeitura de Rio Verde.
// Mesmo banco (Supabase) e mesmo pagamento (função mp-projeto, Mercado Pago) do site Editora Digital.
// Rotas: #/ (início), #/novo (formulário em 3 etapas), #/entrar, #/meus, #/p/<id> (pedido, prévia, pagamento, download).
(function () {
  'use strict';
  const URL_SB = 'https://srupdryynsnkqfgzcnqm.supabase.co';
  const KEY = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ';
  const ARQ = 'https://editoradigital.github.io/'; // onde ficam as prévias e os arquivos cifrados (.bin)
  const VALOR = 50000;
  const sb = window.supabase.createClient(URL_SB, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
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
  const IZ = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
  const ICAD = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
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
    const r = [
      ['3,00 m', 'Recuo da frente: a casa fica 3 m para dentro do lote.'],
      ['1,50 m', 'Dos vizinhos, na parede com janela. Sem janela pode encostar.'],
      [br(L.area * 0.7, 0) + ' m²', 'Área máxima no chão (70% do lote).'],
      [br(L.area * 0.2, 0) + ' m²', 'De grama ou terra (20% do lote), para a chuva entrar.'],
      ['Caixa de recarga', 'Guarda a água da chuva. Já vai no projeto.'],
      ['Calçada 2,50 m', 'Com árvore, lixeira e 1,20 m livre para cadeirante.']
    ];
    const av = [];
    if (L.fr < 10 || L.area < 360) av.push('Lote menor que o padrão da lei (10 m de frente e 360 m²). É comum em loteamentos; o engenheiro confere na certidão de uso do solo.');
    if (L.fr < 7) av.push(`Lote estreito: a casa encosta de um lado e deixa 1,50 m do lado das janelas. Sobram ${br(L.fr - 1.5)} m de largura para a casa.`);
    return { r, av };
  }
  function lerLote(f) {
    const g = n => num(f.elements[n]?.value);
    let fr = g('testada'), fu = g('fundo'), e = g('lado_esq'), d = g('lado_dir');
    if (!isFinite(fu)) fu = fr; if (!isFinite(d)) d = e; if (!isFinite(e)) e = d;
    if (!(fr >= 3 && fr <= 200 && e >= 5 && e <= 400 && fu >= 3 && d >= 5)) return null;
    const area = ((fr + fu) / 2) * ((e + d) / 2);
    return { fr, fu, e, d, area };
  }

  // ---------- roteador ----------
  const rotas = {};
  let vigia = null;
  async function render() {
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

  // ---------- início ----------
  rotas[''] = async () => {
    const c = await cfg();
    const it = ['Planta baixa com cotas', 'Cortes e fachada', 'Planta de situação e implantação', 'Cobertura e caixa de recarga', 'Quadro de áreas e carimbo', 'Vista 3D da casa', 'PDF pronto para imprimir', 'Arquivo do AutoCAD (DWG)'];
    return `<section class="hero">
<div><span class="tag">Padrão Prefeitura de Rio Verde - GO</span>
<h1>Do seu rascunho a lápis ao projeto pronto para aprovar</h1>
<p class="lead">Você desenha a casa no papel, do seu jeito. O engenheiro confere pela lei do município, ajusta o que precisar e explica cada mudança.</p>
<div class="hero-bts"><a class="bt bt-p" href="#/novo">Começar meu projeto</a><a class="bt" href="#/" data-nav="como">Como funciona</a></div>
<div class="preco-faixa"><b>${brl(VALOR)}</b><span>Você vê a prévia antes e só paga se gostar.</span></div></div>
<figure class="hero-fig"><img src="img/casa-exemplo.jpg" srcset="img/casa-exemplo-720.jpg 720w, img/casa-exemplo.jpg 1200w" sizes="(max-width:820px) 100vw, 520px" alt="Vista 3D de uma casa térrea com muro e portão" width="1200" height="800" fetchpriority="high"><figcaption>Vista 3D de um projeto nosso</figcaption></figure>
</section>
<section class="sec" id="como"><h2>Como funciona</h2><p>Quatro passos, sem sair de casa.</p>
<div class="passos"><div class="passo"><i>1</i><b>Lote e dados</b><span>Medidas do lote, proprietário e endereço.</span></div>
<div class="passo"><i>2</i><b>Rascunho</b><span>Desenhe no papel e mande a foto.</span></div>
<div class="passo"><i>3</i><b>Prévia</b><span>Na hora: o <a href="#/exemplo">pré-projeto do lote</a>. Depois: as folhas e o 3D, com o que ajustamos.</span></div>
<div class="passo"><i>4</i><b>Download</b><span>Gostou? Paga e baixa PDF e DWG.</span></div></div></section>
<section class="sec"><h2>O que você recebe</h2><p>Tudo no padrão que a prefeitura pede.</p>
<ul class="recebe">${it.map(t => `<li>${IOK}${t}</li>`).join('')}</ul></section>
<section class="sec" id="modelos"><h2>Modelo de rascunho</h2><p>Use papel quadriculado se tiver: 1 quadradinho = 1 metro. Toque para ampliar.</p>
<div class="modelos"><a class="modelo" href="img/rascunho-12x30.jpg" data-zoom><img src="img/rascunho-12x30-p.jpg" alt="Modelo de rascunho, lote 12 x 30 m" loading="lazy"><span>Lote 12 x 30 m</span></a>
<a class="modelo" href="img/rascunho-5x25.jpg" data-zoom><img src="img/rascunho-5x25-p.jpg" alt="Modelo de rascunho, lote 5 x 25 m" loading="lazy"><span>Lote 5 x 25 m</span></a></div></section>
<section class="sec faq" id="duvidas"><h2>Dúvidas</h2>
<details><summary>Quanto tempo demora?</summary><p>O pré-projeto do lote (implantação, situação e índices) sai na hora, assim que você envia. A prévia completa, com planta, cortes, fachada e 3D, fica pronta ${quando(c)}, e avisamos no seu WhatsApp.</p></details>
<details><summary>Quando eu pago?</summary><p>Só depois de ver a prévia do projeto. Você não paga nada para enviar o rascunho.</p></details>
<details><summary>O que está incluso nos ${brl(VALOR)}?</summary><p>O desenho do projeto arquitetônico padrão prefeitura, em PDF e DWG. Tirar dúvidas sobre o projeto pelo WhatsApp é grátis.</p></details>
<details><summary>E a ART e o acompanhamento da obra?</summary><p>Contratar o engenheiro para a ART ou para acompanhar a obra é um orçamento à parte, pelo WhatsApp.</p></details>
<details><summary>Meu rascunho não segue a norma. E agora?</summary><p>Não precisa desenhar de novo. A gente ajusta pela lei de Rio Verde e explica cada mudança de um jeito simples.</p></details>
<details><summary>Faz para outra cidade?</summary><p>O padrão é o da Prefeitura de Rio Verde - GO. Para outra cidade, fale antes com o engenheiro.</p></details></section>
<section class="cx cta-fim"><h2>Pronto para começar?</h2><p class="mut">Leva poucos minutos. Tenha em mãos as medidas do lote e a foto do rascunho.</p><a class="bt bt-p" href="#/novo">Começar meu projeto</a>
${c.whatsapp ? `<p class="peq" style="margin:14px 0 0"><a target="_blank" rel="noopener" href="${esc(zapUrl(c.whatsapp, 'Olá! Tenho uma dúvida sobre o projeto arquitetônico.'))}">Prefere conversar antes? Chame no WhatsApp</a></p>` : ''}</section>`;
  };

  // ---------- formulário ----------
  let FOTOS = [];
  const RASCUNHO_KEY = 'paRascunho';
  const campo = (rot, nome, extra = '') => `<label class="campo"><span>${rot}</span><input name="${nome}" ${extra}></label>`;
  const lado = (cls, rot, med, viz, vph) => `<div class="lado ${cls}"><b>${rot}</b><div class="med"><input class="inp" name="${med}" inputmode="decimal" placeholder="0,00" aria-label="${rot}: medida em metros" autocomplete="off"></div>${viz ? `<input class="inp viz" name="${viz}" placeholder="${vph}" aria-label="${rot}: vizinho" autocomplete="off">` : ''}</div>`;
  rotas.novo = async () => {
    const u = await eu();
    _pos.push(() => { restaurar(); atualizaLote(); fotosTela(); });
    return `<div class="form-top"><h1>Novo projeto</h1><a class="lk" href="#/">Cancelar</a></div>
<div class="barra" id="barra"><div class="on">1. Lote</div><div>2. Proprietário</div><div>3. Rascunho</div></div>
<form id="paform" novalidate autocomplete="on">
<section class="cx etapa on" data-et="1"><h2>Medidas do lote</h2><p class="mut peq" style="margin:0 0 10px">Olhando da rua, de frente para o lote. Vizinho: ex. Lote 08.</p>
<div class="atalhos"><span>Rápido:</span>${['10x25', '12x30', '5x25', '15x30'].map(t => `<button type="button" class="chip" data-tam="${t}">${t.replace('x', ' x ')}</button>`).join('')}</div>
<div class="lote">
${lado('f', 'Fundo', 'fundo', 'conf_fundo', 'Vizinho')}
${lado('e', 'Esquerdo', 'lado_esq', 'conf_esq', 'Vizinho')}
<div class="terreno" id="terreno"><div><b>Terreno</b><small>digite as medidas</small></div></div>
${lado('d', 'Direito', 'lado_dir', 'conf_dir', 'Vizinho')}
<div class="lado r"><b>Rua</b><div class="med"><input class="inp" name="testada" inputmode="decimal" placeholder="0,00" aria-label="Frente na rua: medida em metros" autocomplete="off"></div></div>
<div class="rua">RUA · calçada 2,50 m</div></div>
<div id="norma"></div>
<div class="acoes"><button type="button" class="bt bt-p" data-ir="2">Continuar</button></div></section>

<section class="cx etapa" data-et="2"><h2>Proprietário e endereço</h2>
${campo('Nome completo', 'nome', 'autocomplete="name" placeholder="Como vai no carimbo"')}
<div class="g2 q">${campo('CPF', 'cpf', 'inputmode="numeric" placeholder="000.000.000-00" maxlength="14"')}${campo('WhatsApp', 'zap', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="(64) 99999-1234"')}</div>
${campo('Cidade', 'cidade', 'value="Rio Verde - GO"')}
<div class="g21">${campo('Rua', 'rua', 'placeholder="Rua, avenida…"')}${campo('Nº', 'numero', 'inputmode="numeric" placeholder="se tiver"')}</div>
<div class="g3">${campo('Quadra', 'quadra', 'placeholder="Qd"')}${campo('Lote', 'lote', 'placeholder="Lt"')}${campo('Bairro', 'bairro', 'placeholder="opcional"')}</div>
<p class="mut peq" style="margin:2px 0 0">Seus dados ficam protegidos: só você e o engenheiro veem. O CPF vai no carimbo, que a prefeitura exige.</p>
<div class="acoes"><button type="button" class="bt bt-volta" data-ir="1">Voltar</button><button type="button" class="bt bt-p" data-ir="3">Continuar</button></div></section>

<section class="cx etapa" data-et="3"><h2>Foto do rascunho</h2><p class="mut peq" style="margin:0 0 10px">Desenhe a casa no papel, a lápis, e tire uma foto. Veja os modelos:</p>
<div class="mini-mod"><a href="img/rascunho-12x30.jpg" data-zoom><img src="img/rascunho-12x30-p.jpg" alt="">Modelo 12 x 30</a><a href="img/rascunho-5x25.jpg" data-zoom><img src="img/rascunho-5x25-p.jpg" alt="">Modelo 5 x 25</a></div>
<label class="drop">${ICAM}Tirar foto ou escolher da galeria<small>Até 4 fotos</small><input type="file" name="fotos" accept="image/*" multiple></label>
<div class="fotos" id="fotos"></div>
<label class="campo"><span>Algum pedido a mais?</span><textarea name="obs" rows="2" maxlength="400" placeholder="Opcional. Ex.: área gourmet no fundo"></textarea></label>
${u ? `<p class="mut peq">Conta: <b>${esc(u.email)}</b></p>` : `<div class="conta"><p>Crie sua conta para acompanhar o projeto (ou entre, se já tem).</p>
<div class="g2 q">${campo('E-mail', 'email', 'type="email" autocomplete="email" inputmode="email" placeholder="voce@email.com"')}${campo('Senha', 'senha', 'type="password" autocomplete="current-password" placeholder="mínimo 6 letras"')}</div></div>`}
<div class="acoes"><button type="button" class="bt bt-volta" data-ir="2">Voltar</button><button class="bt bt-p" id="enviar">Enviar meu rascunho</button></div>
<p class="sim-nao">Assim que enviar, o pré-projeto do seu lote aparece na hora. Você não paga nada agora.</p></section>
</form>`;
  };
  function etapa(n) {
    document.querySelectorAll('.etapa').forEach(s => s.classList.toggle('on', s.dataset.et == n));
    document.querySelectorAll('#barra div').forEach((d, i) => { d.classList.toggle('on', i + 1 == n); d.classList.toggle('ok', i + 1 < n); });
    const f = $('#paform'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function atualizaLote() {
    const f = $('#paform'); if (!f) return;
    const L = lerLote(f), t = $('#terreno'), box = $('#norma');
    document.querySelectorAll('[data-tam]').forEach(b => { const [a, c] = b.dataset.tam.split('x').map(Number); b.classList.toggle('on', !!L && L.fr === a && L.fu === a && L.e === c && L.d === c); });
    if (!L) { t.innerHTML = '<div><b>Terreno</b><small>digite as medidas</small></div>'; box.innerHTML = ''; return; }
    t.innerHTML = `<div><b>${br(L.area)} m²</b><small>${br(L.fr)} x ${br(L.e)} m</small></div>`;
    const { r, av } = regras(L);
    box.innerHTML = `<div class="norma"><h3>O que a lei de Rio Verde pede <small>${br(L.area)} m²</small></h3><div class="regras">${r.map(([v, d]) => `<div class="regra"><b>${esc(v)}</b><span>${esc(d)}</span></div>`).join('')}</div>${av.map(a => `<p class="alerta">${esc(a)}</p>`).join('')}</div>`;
  }
  function validar(n, f) {
    const g = k => (f.elements[k]?.value || '').trim();
    const marca = (k, msg) => { const el = f.elements[k]; if (el) { el.closest('.campo')?.classList.add('erro'); el.focus(); } throw new Error(msg); };
    if (n >= 1) {
      if (!(num(g('testada')) >= 3)) marca('testada', 'Digite a medida da frente (rua). Ex.: 12,00');
      if (!(num(g('lado_esq')) >= 5 || num(g('lado_dir')) >= 5)) marca('lado_esq', 'Digite a medida do lado do lote. Ex.: 30,00');
      if (!lerLote(f)) marca('testada', 'Confira as medidas do lote.');
    }
    if (n >= 2) {
      const nome = g('nome').replace(/\s+/g, ' '); if (nome.length < 5 || nome.split(' ').length < 2) marca('nome', 'Digite o nome completo do proprietário.');
      if (!cpfOk(g('cpf'))) marca('cpf', 'CPF inválido. Confira os números.');
      if (!normZap(g('zap'))) marca('zap', 'WhatsApp inválido. Use DDD + número.');
      for (const [k, r] of [['rua', 'a rua'], ['quadra', 'a quadra'], ['lote', 'o número do lote']]) if (!g(k)) marca(k, 'Digite ' + r + '.');
    }
    if (n >= 3 && !FOTOS.length) throw new Error('Mande a foto do rascunho da casa.');
  }
  // guarda o que foi digitado (menos fotos, CPF e senha) para não perder se a página recarregar
  const GUARDA = ['testada', 'fundo', 'lado_esq', 'lado_dir', 'conf_fundo', 'conf_esq', 'conf_dir', 'nome', 'zap', 'cidade', 'rua', 'numero', 'quadra', 'lote', 'bairro', 'obs', 'email'];
  function guardar() { const f = $('#paform'); if (!f) return; const o = {}; GUARDA.forEach(k => { if (f.elements[k]) o[k] = f.elements[k].value; }); try { sessionStorage.setItem(RASCUNHO_KEY, JSON.stringify(o)); } catch { } }
  function restaurar() { const f = $('#paform'); if (!f) return; let o; try { o = JSON.parse(sessionStorage.getItem(RASCUNHO_KEY) || 'null'); } catch { } if (!o) return; GUARDA.forEach(k => { if (f.elements[k] && o[k] != null && o[k] !== '') f.elements[k].value = o[k]; }); }

  document.addEventListener('input', ev => {
    const t = ev.target, f = t.form; if (!f || f.id !== 'paform') return;
    t.closest('.campo')?.classList.remove('erro');
    if (t.name === 'cpf') t.value = cpfFmt(t.value);
    if (t.name === 'zap') t.value = zapFmt(t.value);
    // inteligente: frente copia para o fundo e um lado copia para o outro, até a pessoa mexer neles
    if (t.name === 'testada' && !f.elements.fundo.dataset.mexeu) f.elements.fundo.value = t.value;
    if (t.name === 'lado_esq' && !f.elements.lado_dir.dataset.mexeu) f.elements.lado_dir.value = t.value;
    if (t.name === 'lado_dir' && !f.elements.lado_esq.dataset.mexeu && !f.elements.lado_esq.value) f.elements.lado_esq.value = t.value;
    if (['fundo', 'lado_dir', 'lado_esq'].includes(t.name)) t.dataset.mexeu = '1';
    if (['testada', 'fundo', 'lado_esq', 'lado_dir'].includes(t.name)) atualizaLote();
    guardar();
  });
  document.addEventListener('blur', ev => {
    const t = ev.target; if (!t.form || t.form.id !== 'paform') return;
    if (['testada', 'fundo', 'lado_esq', 'lado_dir'].includes(t.name)) { const v = num(t.value); if (isFinite(v)) t.value = br(v); }
  }, true);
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
  function fotosTela() { const box = $('#fotos'); if (box) box.innerHTML = FOTOS.map((d, i) => `<div class="foto"><img src="${d}" alt="Foto ${i + 1} do rascunho"><button type="button" data-tira="${i}" aria-label="Tirar foto ${i + 1}">×</button></div>`).join(''); }
  document.addEventListener('change', async ev => {
    const t = ev.target; if (!t.form || t.form.id !== 'paform' || t.name !== 'fotos') return;
    const fs = [...(t.files || [])].slice(0, 4 - FOTOS.length); t.value = '';
    if (!fs.length && FOTOS.length >= 4) return aviso('Já tem 4 fotos.');
    for (const f of fs) { try { FOTOS.push(await comprimir(f)); } catch (x) { aviso(x.message); } }
    fotosTela();
  });

  let enviando = false;
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'paform') return; ev.preventDefault(); if (enviando) return;
    try { validar(3, f); } catch (x) { const n = f.querySelector('.erro') ? +f.querySelector('.erro').closest('.etapa').dataset.et : 3; if (n !== 3) etapa(n); return aviso(x.message); }
    const g = k => (f.elements[k]?.value || '').trim();
    const btn = $('#enviar'); enviando = true; btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      let u = await eu();
      if (!u) {
        const email = g('email').toLowerCase(), senha = f.elements.senha?.value || '';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { f.elements.email.closest('.campo').classList.add('erro'); throw new Error('Digite um e-mail válido.'); }
        if (senha.length < 6) { f.elements.senha.closest('.campo').classList.add('erro'); throw new Error('A senha precisa ter pelo menos 6 letras ou números.'); }
        u = await entrar(email, senha);
      }
      const L = lerLote(f), nome = g('nome').replace(/\s+/g, ' '), cidade = g('cidade') || 'Rio Verde - GO';
      const dados = { origem: 'site-projeto', lote_txt: `${br(L.fr)} x ${br(L.e)} m`, testada: L.fr, fundo: L.fu, lado_esq: L.e, lado_dir: L.d, area_lote: +L.area.toFixed(2),
        conf_fundo: g('conf_fundo'), conf_esq: g('conf_esq'), conf_dir: g('conf_dir'),
        proprietario: nome, cpf: dig(g('cpf')), whatsapp: normZap(g('zap')), cidade_uf: cidade, rua: g('rua'), numero: g('numero'), quadra: g('quadra'), lote: g('lote'), bairro: g('bairro'),
        calcada: 2.5, tipo: 'terrea', obs_cliente: g('obs').slice(0, 400) };
      const titulo = `${nome} · Qd ${g('quadra')} Lt ${g('lote')}`.slice(0, 120);
      const { data, error } = await sb.from('projetos_pedidos').insert({ uid: u.id, publico: true, status: 'enviado', titulo, cidade: cidade.replace(/\s*-\s*GO$/i, '').slice(0, 60) || 'Rio Verde', dados }).select('id').single();
      if (error) throw new Error(/limite|5 pedidos|check|policy/i.test(error.message) ? 'Você já enviou muitos pedidos hoje. Tente amanhã ou fale com o engenheiro.' : error.message);
      for (let i = 0; i < FOTOS.length; i++) { const r = await sb.from('projetos_fotos').insert({ pedido_id: data.id, nome: `rascunho-${i + 1}.jpg`, img: FOTOS[i] }); if (r.error) throw r.error; }
      FOTOS = []; try { sessionStorage.removeItem(RASCUNHO_KEY); } catch { }
      aviso('Rascunho enviado!'); location.hash = '#/p/' + data.id;
    } catch (x) { aviso(x.message || 'Não consegui enviar. Tente de novo.'); btn.disabled = false; btn.textContent = 'Enviar meu rascunho'; }
    finally { enviando = false; }
  });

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
  rotas.entrar = async () => {
    const u = await eu();
    if (u) return `<div class="cx auth"><h2>Você está na conta</h2><p class="mut">${esc(u.email)}</p><div class="acoes"><a class="bt bt-p" href="#/meus">Meus projetos</a><button class="bt" data-sair>Sair</button></div></div>`;
    return `<form class="cx auth" id="faut" novalidate><h2>Entrar</h2><p class="mut peq" style="margin:0 0 12px">Use seu e-mail e senha. Se ainda não tem conta, ela é criada agora.</p>
${campo('E-mail', 'email', 'type="email" autocomplete="email" inputmode="email" required')}${campo('Senha', 'senha', 'type="password" autocomplete="current-password" required')}
<button class="bt bt-p bt-w">Entrar</button><p style="text-align:center;margin:10px 0 0"><button type="button" class="lk" data-esqueci>Esqueci a senha</button></p></form>`;
  };
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'faut' && f.id !== 'fnova') return; ev.preventDefault();
    const b = f.querySelector('button.bt'); b.disabled = true;
    try {
      if (f.id === 'fnova') {
        const s = f.elements.senha.value; if (s.length < 6) throw new Error('A senha precisa ter pelo menos 6 letras ou números.');
        const { error } = await sb.auth.updateUser({ password: s }); if (error) throw new Error(error.message);
        aviso('Senha trocada.'); location.hash = '#/meus'; return;
      }
      const email = f.elements.email.value.trim().toLowerCase(), senha = f.elements.senha.value;
      if (!email || senha.length < 6) throw new Error('Digite o e-mail e a senha (mínimo 6).');
      await entrar(email, senha); aviso('Pronto, você entrou.'); location.hash = _voltar; _voltar = '#/meus';
    } catch (x) { aviso(x.message); } finally { b.disabled = false; }
  });
  rotas.senha = async () => `<form class="cx auth" id="fnova"><h2>Nova senha</h2>${campo('Nova senha', 'senha', 'type="password" autocomplete="new-password" required')}<button class="bt bt-p bt-w">Salvar senha</button></form>`;
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') location.hash = '#/senha'; });
  async function exigeConta(volta) { const u = await eu(); if (!u) { _voltar = volta; location.hash = '#/entrar'; return null; } return u; }

  // ---------- meus projetos ----------
  const ST = { enviado: ['Recebido', 'av'], gerando: ['Engenheiro desenhando', 'av'], desenhando: ['Engenheiro desenhando', 'av'], ajuste: ['Falta uma informação', 'av'], pronto: ['Prévia pronta', 'ok'], rascunho: ['Rascunho', ''] };
  const selo = p => p.pago_em ? '<span class="selo ok">Pago, liberado</span>' : `<span class="selo ${ST[p.status]?.[1] || ''}">${esc(ST[p.status]?.[0] || p.status)}</span>`;
  rotas.meus = async () => {
    const u = await exigeConta('#/meus'); if (!u) return null;
    const { data } = await sb.from('projetos_pedidos').select('id,titulo,status,pago_em,criado_em,dados').eq('uid', u.id).eq('publico', true).order('criado_em', { ascending: false });
    const it = (data || []).map(p => `<a class="cx" href="#/p/${p.id}"><div><b>Pedido ${numPed(p.id)}</b><div class="mut peq">${new Date(p.criado_em).toLocaleDateString('pt-BR')} · ${esc(p.dados?.lote_txt || '')}</div></div>${selo(p)}</a>`).join('');
    return `<div class="form-top"><h1>Meus projetos</h1><button class="lk" data-sair>Sair</button></div><p class="mut peq" style="margin:0">${esc(u.email)}</p>
<div class="lista">${it || '<div class="cx vazio"><p class="mut">Nenhum projeto ainda.</p></div>'}</div><a class="bt bt-p bt-w" href="#/novo">Novo projeto</a>`;
  };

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
  function esperando(p, c, d, msg) {
    const L = { fr: +d.testada || 0, area: +d.area_lote || (+d.testada || 0) * (+d.lado_esq || 0) }, rg = L.area ? regras(L) : { r: [], av: [] };
    const passos = [
      ['ok', 'Agora', 'Recebemos o rascunho e o seu pré-projeto saiu na hora (logo abaixo).'],
      ['av', c?.prazo ? 'Em até ' + c.prazo : 'Próximo passo', 'O engenheiro desenha a planta da casa, cortes, fachada e a vista 3D, corrigindo o que a lei pede.'],
      ['', 'Quando ficar pronto', `A prévia completa aparece aqui e avisamos no seu WhatsApp ${esc(fmtZap(d.whatsapp))}.`],
      ['', 'Se gostar', `Paga ${brl(VALOR)} por Pix ou cartão e baixa PDF e DWG na hora.`]];
    return `<section class="cx"><h2>O que acontece agora</h2><ol class="linha">${passos.map(([k, t, x]) => `<li class="${k}"><b>${t}</b><span>${x}</span></li>`).join('')}</ol>
<p class="mut peq" style="margin:8px 0 0">Você não paga nada agora. Para voltar aqui, toque em Meus projetos.</p></section>
<section class="cx"><h2>Seu pré-projeto</h2><p class="mut peq" style="margin:0 0 10px">Feito na hora com as medidas do seu lote: implantação, situação, quadro de áreas e índices de Rio Verde. Toque para ampliar.</p>
<div class="prev pre" id="preproj"><figure><p class="peq">Montando…</p><figcaption>Folha A1 · pré-projeto</figcaption></figure></div></section>
${rg.r.length ? `<section class="cx"><h2>O que a lei pede no seu lote</h2><div class="regras">${rg.r.map(([v, t]) => `<div class="regra"><b>${esc(v)}</b><span>${esc(t)}</span></div>`).join('')}</div>${rg.av.map(a => `<p class="alerta">${esc(a)}</p>`).join('')}</section>` : ''}
<section class="cx">${zapBtn(c, msg)}</section>`;
  }
  function preProjeto(d) {
    const box = $('#preproj figure'); if (!box) return;
    try {
      const rv = window.__rv; if (!rv) throw 0;
      const dd = { ...d, cpf: cpfMask(d.cpf), calcada: d.calcada || 2.5 };
      const { D } = rv.folha(dd, rv.calc(dd)), svg = rv.svg(D);
      box.querySelector('.peq')?.remove(); box.insertAdjacentHTML('afterbegin', svg); box.dataset.svg = '1';
      const L = dd.testada && dd.lado_esq ? rv.lote(dd) : null;
      if (L) { // recorte da implantação, maior, antes da folha inteira
        const fig = document.createElement('figure'); fig.dataset.svg = '1';
        fig.innerHTML = svg.replace('viewBox="0 0 841 594"', 'viewBox="35 12 600 410"') + '<figcaption>Implantação do seu lote</figcaption>';
        box.parentNode.insertBefore(fig, box);
      }
    } catch { const q = box.querySelector('.peq'); if (q) q.textContent = 'Não consegui montar o pré-projeto agora. Atualize a página.'; }
  }

  // exemplo aberto: o que o cliente recebe na hora (lote 12 x 30)
  rotas.exemplo = async () => {
    const d = { testada: 12, fundo: 12, lado_esq: 30, lado_dir: 30, area_lote: 360, proprietario: 'Seu nome', rua: 'Rua do seu lote', quadra: '10', lote: '05', bairro: 'Seu bairro', conf_esq: 'Lote 04', conf_dir: 'Lote 06', conf_fundo: 'Lote 12', calcada: 2.5, tipo: 'terrea' };
    _pos.push(() => preProjeto(d));
    return `<div class="form-top"><h1>Exemplo de pré-projeto</h1><a href="#/">Voltar</a></div>
<p class="mut" style="margin:0 0 12px">É isto que aparece na hora em que você envia o rascunho, já com as medidas do seu lote. Toque na folha para ampliar.</p>
<section class="cx"><div class="prev pre" id="preproj"><figure><p class="peq">Montando…</p><figcaption>Folha A1 · pré-projeto de exemplo</figcaption></figure></div></section>
<a class="bt bt-p bt-w" href="#/novo">Começar meu projeto</a>`;
  };

  // ---------- pedido ----------
  rotas.p = async id => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return '<div class="cx vazio"><p>Projeto não encontrado.</p></div>';
    const u = await exigeConta('#/p/' + id); if (!u) return null;
    const { data: p } = await sb.from('projetos_pedidos').select('id,uid,status,dados,obs,correcoes,previa,valor_cents,pago_em,projeto_id,criado_em').eq('id', id).maybeSingle();
    if (!p) return '<div class="cx vazio"><h2>Projeto não encontrado</h2><p class="mut">Confira se entrou com a mesma conta que enviou o rascunho.</p><a class="bt" href="#/meus">Meus projetos</a></div>';
    const c = await cfg(), d = p.dados || {}, ped = numPed(p.id), valor = p.valor_cents || VALOR;
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd ' + d.quadra : '', d.lote ? 'Lt ' + d.lote : '', d.bairro].filter(Boolean).join(', ');
    const fase = p.pago_em ? 4 : p.status === 'pronto' ? 3 : p.status === 'ajuste' ? 1 : 2;
    const msg = `Olá! Sou ${d.proprietario || ''}, pedido ${ped} do projeto arquitetônico. Tenho uma dúvida:`;
    const cab = `<section class="cx"><div class="form-top" style="margin:0"><h1 style="font-size:1.35rem">Pedido ${ped}</h1>${selo(p)}</div>
<div class="status">${['Recebido', 'Pré-projeto', 'Prévia completa', 'Liberado'].map((t, i) => `<div class="${i < fase ? 'on' : ''}">${t}</div>`).join('')}</div>
<div class="dados"><div>Proprietário<b>${esc(d.proprietario || '-')}</b></div><div>CPF<b>${esc(cpfMask(d.cpf) || '-')}</b></div><div>Lote<b>${esc(d.lote_txt || '-')}</b></div><div>Endereço<b>${esc(end || '-')}</b></div><div>Cidade<b>${esc(d.cidade_uf || 'Rio Verde - GO')}</b></div></div></section>`;
    let corpo = '';
    if (p.status === 'ajuste') corpo = `<section class="cx"><h2>Falta uma informação</h2><p>${esc(p.obs || 'O engenheiro vai falar com você pelo WhatsApp.')}</p>${zapBtn(c, msg, 'Responder no WhatsApp')}</section>`;
    else if (p.status !== 'pronto') { corpo = esperando(p, c, d, msg); _pos.push(() => preProjeto(d)); }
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
<p class="mut peq">Precisa de engenheiro para a ART ou para acompanhar a obra? Peça um orçamento pelo WhatsApp.</p></section>`
        : `<section class="cx" id="pagar"><h2>Gostou? Baixe o seu projeto</h2><div class="preco"><b>${brl(valor)}</b><span class="mut">PDF padrão prefeitura e DWG do AutoCAD.</span></div>
<div class="down"><button class="bt bt-lock" disabled>${ICAD}Download libera após o pagamento</button>${zapic}</div>
<div class="bts2"><button class="bt bt-p" data-pagar="pix">Pagar com Pix</button><button class="bt" data-pagar="cartao">Pagar com cartão</button></div>
<div id="pix"></div>
<p class="mut peq">Tirar dúvidas com o engenheiro pelo WhatsApp é grátis. ART e acompanhamento da obra são orçamento à parte.</p></section>`;
      corpo = notas + prev + pagar;
      _pos.push(() => mostrarPrevia(p));
      if (!p.pago_em) _pos.push(() => vigiar(p.id));
    }
    return cab + corpo + '<p><a href="#/meus">Meus projetos</a></p>';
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
    const t = ev.target.closest && ev.target.closest('[data-ir],[data-tam],[data-tira],[data-zoom],[data-nav],[data-pagar],[data-baixa],[data-copia],[data-sair],[data-esqueci],#tema');
    if (!t) return;
    if (t.id === 'tema') {
      const escuro = getComputedStyle(document.documentElement).colorScheme.includes('dark');
      const novo = escuro ? 'claro' : 'escuro'; document.documentElement.dataset.tema = novo; try { localStorage.setItem('paTema', novo); } catch { } return;
    }
    if (t.dataset.nav) { ev.preventDefault(); if (location.hash.replace(/^#\/?/, '') === '') { $('#' + t.dataset.nav)?.scrollIntoView({ behavior: 'smooth' }); } else { _rolarPara = t.dataset.nav; location.hash = '#/'; } return; }
    if (t.dataset.zoom != null) { ev.preventDefault(); const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = `<img src="${esc(t.getAttribute('href'))}" alt="Modelo de rascunho ampliado">`; z.onclick = () => z.remove(); document.body.appendChild(z); return; }
    if (t.dataset.ir) { const f = $('#paform'), n = +t.dataset.ir, atual = +f.querySelector('.etapa.on').dataset.et; if (n > atual) { try { validar(atual, f); } catch (x) { return aviso(x.message); } } return etapa(n); }
    if (t.dataset.tam) {
      const f = $('#paform'), [a, c] = t.dataset.tam.split('x').map(Number);
      f.elements.testada.value = br(a); f.elements.fundo.value = br(a); f.elements.lado_esq.value = br(c); f.elements.lado_dir.value = br(c);
      ['fundo', 'lado_dir', 'lado_esq'].forEach(k => delete f.elements[k].dataset.mexeu); atualizaLote(); guardar(); return;
    }
    if (t.dataset.tira != null) { FOTOS.splice(+t.dataset.tira, 1); return fotosTela(); }
    if (t.dataset.pagar) { ev.preventDefault(); return pagar(t.dataset.pagar, t); }
    if (t.dataset.baixa) { ev.preventDefault(); return baixarArq(t.dataset.baixa, t); }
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
  rodape(); render().then(() => cfg(true)).then(zapFlut);
})();
