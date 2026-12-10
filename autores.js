// "Publique seu livro": área do autor (enviar, pagar R$ 5, acompanhar) e fila do dono (aprovar, ajuste, repasses).
(function () {
  'use strict';
  const sb = () => window.__sb;
  const PRECO_MIN = 990, PRECO_MAX = 4990;
  const PARTE = 0.7, MIN_PAG = 20, TAXA = 500;
  const TERMOS_VER = '10/12/2026';
  const ST = { pagamento: ['Falta pagar a taxa', 'aviso'], fila: ['Em análise', 'info'], ajuste: ['Precisa de ajuste', 'aviso'], aprovado: ['Na loja', 'ok'], recusado: ['Recusado', 'erro'] };
  const ALERTA = /\b(porn\w*|sexo expl[ií]cito|nazis\w*|pedofil\w*|zoofil\w*|terroris\w*|fabricar (bomba|arma)|comprar droga)\b/gi;

  async function eu() { try { return (await sb().auth.getSession()).data.session?.user || null; } catch { return null; } }
  async function fn(body) {
    const { data, error } = await sb().functions.invoke('autores', { body });
    if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui agora. Tente de novo.'); }
    return data;
  }
  const novoId = () => 'a' + [...crypto.getRandomValues(new Uint8Array(11))].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
  const selo = s => { const [t, c] = ST[s] || [s, '']; return `<span class="aut-st ${c}">${t}</span>`; };
  const parte = c => Math.round(c * PARTE);

  // ---------- conferência do PDF no aparelho (o servidor confere de novo) ----------
  let pdfjsP = null;
  async function conferirPdf(file, cat, aviso) {
    if (file.size > 30 * 1024 * 1024) throw new Error('O PDF passa de 30 MB. Diminua o arquivo e envie de novo.');
    const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()); if (head !== '%PDF-') throw new Error('Esse arquivo não é um PDF.');
    pdfjsP ||= import('./pdfjs/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.js', document.baseURI).href; return m; });
    const pdfjs = await pdfjsP;
    let doc; try { doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch { throw new Error('Não consegui abrir o PDF. Ele pode estar com senha ou com defeito.'); }
    const n = doc.numPages; if (n < MIN_PAG) throw new Error(`Seu livro tem ${n} páginas. O mínimo é ${MIN_PAG}.`);
    const ate = Math.min(n, 120); let comTexto = 0; const achados = new Set();
    for (let i = 1; i <= ate; i++) {
      if (aviso && i % 10 === 1) aviso(`Conferindo o livro… página ${i} de ${ate}`);
      const tc = await (await doc.getPage(i)).getTextContent(); const t = tc.items.map(x => x.str).join(' ');
      if (t.replace(/\s/g, '').length > 60) comTexto++;
      for (const m of t.matchAll(ALERTA)) achados.add(m[0].toLowerCase());
    }
    if (cat !== 'infantil' && comTexto < ate * 0.6) throw new Error('O PDF parece ser só imagem (foto ou escaneado). Envie o PDF com o texto digitado.');
    return { paginas: n, alertas: [...achados].slice(0, 10).map(x => 'Palavra para conferir: ' + x) };
  }

  // ---------- página de apresentação + formulário ----------
  const comoFunciona = `<ol class="steps aut-passos">
    <li><span><b>Envie o PDF</b> do seu livro (mínimo ${MIN_PAG} páginas) com título, descrição e capa. Livro feito com IA também vale, desde que revisado.</span></li>
    <li><span><b>O site confere na hora</b>: número de páginas, texto de verdade e arquivo repetido.</span></li>
    <li><span><b>Pague R$ 5 no Pix</b> para enviar à análise. Se pedirmos ajuste, você corrige sem pagar de novo.</span></li>
    <li><span><b>A editora revisa</b> e coloca na loja, com página no Google e leitura em voz.</span></li>
    <li><span><b>Você recebe 70% de cada venda</b> no seu Pix. A loja fica com 30%.</span></li></ol>`;

  // vitrine da página de publicar: grade (padrão) ou fileira, com o Filho Pobre e o Pipo na frente
  let vitLivros = [];
  const vitHtml = modo => modo === 'fileira' ? `<div class="trilho2">${vitLivros.map(cartao).join('')}</div>` : gradeHtml(vitLivros);
  async function vitrine() {
    try {
      const bs = (await books()).filter(b => b.status === 'published' && !b.demo); if (!bs.length) return '';
      // um de cada área, com preços variados (escolha do dono); depois completa com os demais
      const VIT = ['crie-ebook-ia', 'o-filho-pobre', 'pipo-pinguim', 'soja-milho-safrinha', 'instagram-que-vende', 'inteligencia-artificial', 'helena', 'ingles-dia-a-dia', 'curriculo-entrevista', 'demo1', 'emagrecer-com-saude', 'aprovado-com-metodo'];
      const escolhidos = VIT.map(id => bs.find(b => b.id === id)).filter(Boolean);
      vitLivros = [...escolhidos, ...bs.filter(b => !escolhidos.includes(b))].slice(0, 12);
      const modo = ls.get('vit:modo', 'grade');
      return `<section class="prat aut-vitrine"><div class="prat-top"><div><h2>Veja o que já vende aqui</h2><span>Seu livro aparece junto com estes</span></div><a href="#/catalogo">Ver todos ›</a></div>
        <div class="vit-bt"><button type="button" data-vit="grade" class="${modo === 'grade' ? 'on' : ''}">▦ Grade</button><button type="button" data-vit="fileira" class="${modo === 'fileira' ? 'on' : ''}">⇆ Fileira</button></div>
        <div id="vitLista">${vitHtml(modo)}</div></section>`;
    } catch { return ''; }
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-vit]'); if (!b) return; const modo = b.dataset.vit; ls.set('vit:modo', modo);
    b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    const l = document.getElementById('vitLista'); if (l) l.innerHTML = vitHtml(modo);
  });
  R.publicar = async (p, id) => {
    const user = await eu();
    if (!user || !sessao()) return `<section class="aut card"><h1>Publique seu livro</h1><p class="muted">Escreveu um livro, ou criou um com inteligência artificial? Coloque à venda na Editora Digital.</p>${comoFunciona}
      <a class="btn buy" href="#/entrar" data-voltar="#/publicar" style="width:100%">Entrar ou criar conta para publicar</a>
      <p class="small muted" style="text-align:center">Leia os <a href="#/termos-autor">termos para autores</a>.</p></section>${await vitrine()}`;
    let e = null;
    if (id) { const { data } = await sb().from('envios').select('*').eq('id', id).maybeSingle(); e = data;
      if (!e) return '<p class="empty">Envio não encontrado.</p>';
      if (!['pagamento', 'ajuste'].includes(e.status)) { location.replace('#/meus-livros'); return ''; } }
    const v = k => esc(e?.[k] ?? '');
    const preco = e?.price_cents || 1990;
    return `<section class="aut"><h1>${e ? 'Corrigir e reenviar' : 'Publique seu livro'}</h1>
    ${e?.msg ? `<div class="alert"><b>Mensagem da editora:</b> ${esc(e.msg)}</div>` : ''}
    ${e ? '' : `<details class="card aut-como"><summary><b>Como funciona</b> · R$ 5 para publicar, 70% das vendas para você</summary>${comoFunciona}</details>`}
    ${await (async () => { const pill = await mpPill('publicar'); return pill ? `<div class="card mp-pub"><div><b>Receba 70% direto no seu Mercado Pago</b><span class="small muted">Conecte uma vez, antes de preencher. Cada venda é dividida na hora pelo Mercado Pago. Sem conectar, a editora repassa por Pix.</span></div>${pill}</div>` : ''; })()}
    <form class="form card" id="fautor" data-id="${esc(e?.id || novoId())}" data-edita="${e ? 1 : ''}">
      <label>Título do livro</label><input name="titulo" required minlength="3" maxlength="140" value="${v('titulo')}" placeholder="Ex.: Guia prático de vendas no Instagram">
      <label>Subtítulo <span class="small muted">(opcional)</span></label><input name="subtitulo" maxlength="120" value="${v('subtitulo')}">
      <label>Nome do autor na loja</label><input name="autor_nome" required minlength="2" maxlength="60" value="${v('autor_nome')}" placeholder="Seu nome ou nome artístico">
      <div class="ed-2"><div><label>Categoria</label><select name="cat">${CATS.map(c => `<option value="${c[0]}" ${e?.cat === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</select></div>
      <div><label>Preço (R$)</label><input name="preco" required inputmode="decimal" value="${(preco / 100).toFixed(2).replace('.', ',')}" placeholder="Ex.: 19,90"></div></div>
      <p class="small aut-ganho" id="autGanho">Você recebe ${brl(parte(preco))} por venda.</p>
      <label>Descrição <span class="small muted" id="autCont"></span></label><textarea name="descricao" rows="5" minlength="80" maxlength="4000" required placeholder="Do que o livro trata, para quem é e o que a pessoa vai aprender.">${v('descricao')}</textarea>
      <div class="ed-linha"><span class="ed-ic">${IC.pdf}</span><div class="ed-txt"><b>Arquivo PDF</b><span id="autPdf" class="small muted">${e ? `PDF enviado (${e.paginas || '?'} páginas). Troque se corrigiu o livro.` : `Mínimo ${MIN_PAG} páginas, até 30 MB`}</span></div><label class="btn sm ghost">${e ? 'Trocar' : 'Escolher'}<input type="file" name="pdf" accept="application/pdf,.pdf" hidden></label></div>
      <div class="aut-capa"><div class="cover"><img id="autPrev" alt="Capa"></div><div><b>Capa</b><input type="hidden" name="cm" value="${e ? 'keep' : 'gen'}">
        <label class="btn sm">${IC.img} Escolher imagem<input type="file" name="capa" accept="image/*" hidden></label>
        <button type="button" class="lnk" id="autGerar">ou gerar capa automática</button></div></div>
      <label>Sua chave Pix <span class="small muted">(para receber as vendas)</span></label><input name="pix_chave" required minlength="5" maxlength="120" value="${v('pix_chave')}" placeholder="CPF, e-mail, celular ou chave aleatória">
      <label class="aut-aceite"><input type="checkbox" name="aceite" required> <span>Declaro que sou o autor deste livro ou tenho autorização para vendê-lo, que ele não é plágio e que respondo sozinho por qualquer violação de direitos autorais. Li e aceito os <a href="#/termos-autor" target="_blank">termos para autores</a>.</span></label>
      <div class="alert err" id="autErr" hidden></div>
      <button class="btn buy" style="width:100%">${e ? 'Reenviar para análise' : 'Conferir e continuar'}</button>
      <p class="small muted" style="text-align:center">${e?.pago_em ? 'Sua taxa já está paga: o reenvio vai direto para a análise.' : 'Depois da conferência, você paga R$ 5 no Pix.'}</p>
    </form></section>${e ? '' : await vitrine()}`;
  };

  async function capaPrevia(f, e) {
    const img = document.getElementById('autPrev'); if (!img) return;
    if (f.cm.value === 'gen') { const bl = await gerarCapa(f.titulo.value || 'Título do livro', f.autor_nome.value || 'Autor', f.cat.value); f._capa = bl; img.src = URL.createObjectURL(bl); }
    else if (f.cm.value === 'keep' && f.dataset.edita && !img.src) {
      const u = await eu(); const { data } = await sb().storage.from('envios').createSignedUrl(`${u.id}/${f.dataset.id}.png`, 1800); if (data?.signedUrl) img.src = data.signedUrl; }
  }
  window.__autPrev = capaPrevia;
  let tPrev = 0;
  document.addEventListener('input', ev => {
    const f = ev.target.closest('#fautor'); if (!f) return;
    if (ev.target.name === 'preco') { const c = toCents(ev.target.value); document.getElementById('autGanho').textContent = c >= PRECO_MIN && c <= PRECO_MAX ? `Você recebe ${brl(parte(c))} por venda.` : `Escolha um preço entre ${brl(PRECO_MIN)} e ${brl(PRECO_MAX)}.`; }
    if (ev.target.name === 'descricao') { const n = ev.target.value.trim().length; document.getElementById('autCont').textContent = n < 80 ? `(faltam ${80 - n} letras)` : `(${n} letras)`; }
    if (['titulo', 'autor_nome'].includes(ev.target.name) && f.cm.value === 'gen') { clearTimeout(tPrev); tPrev = setTimeout(() => capaPrevia(f), 400); }
  });
  document.addEventListener('change', async ev => {
    const f = ev.target.closest('#fautor'); if (!f) return;

    if (ev.target.name === 'cat' && f.cm.value === 'gen') capaPrevia(f);
    if (ev.target.name === 'pdf' && ev.target.files[0]) document.getElementById('autPdf').textContent = ev.target.files[0].name;
    if (ev.target.name === 'capa' && ev.target.files[0]) {
      try { const bl = await lerImagem(ev.target.files[0]); f._capa = bl; f.cm.value = 'img'; document.getElementById('autPrev').src = URL.createObjectURL(bl); }
      catch (x) { toast(x.message); ev.target.value = ''; } }
  });
  document.addEventListener('click', ev => {
    const g = ev.target.closest('#autGerar'); if (g) { const f = g.closest('form'); f.cm.value = 'gen'; capaPrevia(f); return; }
    const v = ev.target.closest('[data-voltar]'); if (v) ls.set('voltar', v.dataset.voltar);
  });

  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'fautor') return; ev.preventDefault();
    const err = document.getElementById('autErr'); const btn = f.querySelector('button.btn.buy'); const txtBt = btn.textContent;
    const falha = m => { err.hidden = false; err.textContent = m; btn.disabled = false; btn.textContent = txtBt; err.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    err.hidden = true; btn.disabled = true;
    const id = f.dataset.id; const pdf = f.pdf.files[0];
    if (!pdf && !f.dataset.edita) return falha('Escolha o arquivo PDF do livro.');
    if (f.descricao.value.trim().length < 80) return falha('A descrição precisa ter pelo menos 80 letras.');
    if (!f.aceite.checked) return falha('Aceite os termos para autores.');
    const precoC = toCents(f.preco.value); if (!(precoC >= PRECO_MIN && precoC <= PRECO_MAX)) return falha(`Escolha um preço entre ${brl(PRECO_MIN)} e ${brl(PRECO_MAX)}.`);
    try {
      const u = await eu(); if (!u) { ls.set('voltar', '#/publicar'); location.hash = '#/entrar'; return; }
      let alertas = [];
      if (pdf) { const r = await conferirPdf(pdf, f.cat.value, m => { btn.textContent = m; }); alertas = r.alertas;
        btn.textContent = 'Enviando o PDF… (pode levar 1 minuto)';
        const { error } = await sb().storage.from('envios').upload(`${u.id}/${id}.pdf`, pdf, { upsert: true, contentType: 'application/pdf' }); if (error) throw new Error('Falha ao enviar o PDF: ' + error.message); }
      if (f.cm.value !== 'keep') {
        btn.textContent = 'Enviando a capa…'; const capa = f._capa || await gerarCapa(f.titulo.value, f.autor_nome.value, f.cat.value);
        const { error } = await sb().storage.from('envios').upload(`${u.id}/${id}.png`, capa, { upsert: true, contentType: 'image/png' }); if (error) throw new Error('Falha ao enviar a capa: ' + error.message); }
      btn.textContent = 'Conferindo tudo…';
      const r = await fn({ acao: 'enviar', id, titulo: f.titulo.value, subtitulo: f.subtitulo.value, autor_nome: f.autor_nome.value, cat: f.cat.value, preco_cents: precoC, descricao: f.descricao.value, pix_chave: f.pix_chave.value, aceite: true, termos_versao: TERMOS_VER, alertas });
      toast(r.status === 'fila' ? 'Reenviado! A editora vai analisar.' : 'Tudo certo! Agora pague a taxa de R$ 5.');
      location.hash = '#/meus-livros?pagar=' + (r.status === 'pagamento' ? id : '');
    } catch (x) { falha(x.message); }
  });

  // ---------- painel do autor ----------
  let poll = null;

  // ---------- conectar o Mercado Pago do autor (divisão automática 70/30) ----------
  async function mpFn(acao, volta) {
    const { data, error } = await sb().functions.invoke('mp-conectar', { body: { acao, volta } });
    if (error || data?.error) { let m = data?.error; try { m = m || (await error.context.json()).error; } catch { } throw new Error(m || 'Não consegui agora. Tente de novo.'); }
    return data;
  }
  async function mpCard() {
    let st; try { st = await mpFn('status'); } catch { return ''; }
    if (st.conectado) return `<div class="card mp-card ok"><b>✓ Mercado Pago conectado</b><p class="small">Cada venda do seu livro é dividida na hora pelo Mercado Pago: <b>70% caem direto na sua conta</b> e 30% ficam com a editora. Ninguém precisa repassar nada.</p><button class="btn sm ghost" data-mp="desconectar">Desconectar</button></div>`;
    if (!st.ligado) return `<div class="card mp-card"><b>Em breve: receba direto no seu Mercado Pago</b><p class="small muted">Você vai poder conectar sua conta do Mercado Pago e receber 70% de cada venda na hora. Por enquanto, a editora repassa sua parte por Pix.</p></div>`;
    return `<div class="card mp-card"><b>Receba direto no seu Mercado Pago</b><p class="small">Conecte sua conta uma vez só. Quando alguém comprar seu livro, o próprio Mercado Pago divide o pagamento: <b>70% caem direto na sua conta</b> e 30% ficam com a editora. Você não digita senha nem chave aqui no site.</p><p class="small muted">Não tem conta? Crie grátis no app do Mercado Pago, só com CPF.</p><button class="btn buy" data-mp="iniciar">Conectar meu Mercado Pago</button></div>`;
  }
  window.__mpCard = mpCard;
  const MP_MSG = { ok: 'Mercado Pago conectado! Suas vendas agora caem direto na sua conta.', cancelado: 'Conexão cancelada.', expirou: 'O tempo acabou. Toque em Conectar de novo.', erro: 'O Mercado Pago não confirmou a conexão. Tente de novo.', off: 'A conexão ainda não foi liberada pela loja.' };
  function avisoMp() { const m = (location.hash.match(/[?&]mp=([a-z]+)/) || [])[1]; if (!m) return; setTimeout(() => toast(MP_MSG[m] || MP_MSG.erro), 300); history.replaceState(null, '', location.hash.replace(/[?&]mp=[a-z]+/, '')); }
  const MP_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12l5-4 4 3 3-2 6 4"/><path d="M7 8l5 5a1.5 1.5 0 0 0 2-2"/><path d="M12 13l2 2a1.5 1.5 0 0 0 2-2l-2-2"/></svg>';
  async function mpPill(volta) {
    avisoMp();
    let st; try { st = await mpFn('status'); } catch { return ''; }
    if (st.conectado) return `<button class="bt-mp ok" data-mp="info">✓ Mercado Pago conectado</button>`;
    return `<button class="bt-mp" data-mp="${st.ligado ? 'iniciar' : 'embreve'}" data-volta="${esc(volta)}">Conectar Mercado Pago</button>`;
  }
  window.__mpPill = mpPill;
  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-mp]'); if (!b) return;
    const acao = b.dataset.mp;
    if (acao === 'embreve') return toast('Em breve! Quando liberar, você conecta aqui e recebe 70% de cada venda direto no seu Mercado Pago.');
    if (acao === 'info') { if (confirm('Seu Mercado Pago está conectado: 70% de cada venda do seu livro cai direto na sua conta. Quer desconectar?')) { try { await mpFn('desconectar'); toast('Mercado Pago desconectado.'); render(); } catch (x) { toast(x.message); } } return; }
    if (acao === 'desconectar' && !confirm('Desconectar o Mercado Pago? Suas próximas vendas voltam a ser repassadas por Pix.')) return;
    b.disabled = true; const t = b.textContent; b.textContent = 'Aguarde…';
    try { const r = await mpFn(acao, b.dataset.volta); if (acao === 'iniciar' && r.url) { location.href = r.url; return; } toast('Mercado Pago desconectado.'); render(); }
    catch (x) { toast(x.message); b.disabled = false; b.textContent = t; }
  });
  R['meus-livros'] = async (p) => {
    clearInterval(poll);
    const u = await eu(); if (!u || !sessao()) { ls.set('voltar', '#/meus-livros'); location.hash = '#/entrar'; return ''; }
    const [{ data: es }, { data: vs }] = await Promise.all([sb().from('envios').select('*').eq('autor_uid', u.id).order('criado', { ascending: false }), sb().from('vendas_autor').select('*').eq('autor_uid', u.id)]);
    const lista = es || [], vendas = vs || [];
    const aReceber = vendas.filter(x => !x.repassado_em).reduce((s, x) => s + x.parte_cents, 0), recebido = vendas.filter(x => x.repassado_em).reduce((s, x) => s + x.parte_cents, 0);
    const capas = {}; if (lista.length) { const { data } = await sb().storage.from('envios').createSignedUrls(lista.map(e => `${u.id}/${e.id}.png`), 1800); (data || []).forEach((d, i) => { if (d.signedUrl) capas[lista[i].id] = d.signedUrl; }); }
    const porLivro = id => vendas.filter(x => x.livro === id).length;
    const item = e => `<div class="adm-item aut-item"><div class="cover">${capas[e.id] ? `<img src="${esc(capas[e.id])}" alt="">` : ''}</div><div class="adm-info"><b>${esc(e.titulo)}</b>
      <div class="adm-tags">${selo(e.status)}<span>${brl(e.price_cents)}</span><span>${e.paginas || '?'} pág.</span>${e.status === 'aprovado' ? `<span class="ok">${porLivro(e.id)} vendas</span>` : ''}</div>
      ${e.msg && ['ajuste', 'recusado'].includes(e.status) ? `<div class="alert small"><b>Editora:</b> ${esc(e.msg)}</div>` : ''}
      ${e.status === 'fila' ? '<p class="small muted">A editora está analisando. A resposta aparece aqui.</p>' : ''}
      <div class="adm-bt">${e.status === 'pagamento' ? `<button class="btn sm buy" data-pixpub="${e.id}">Pagar ${brl(TAXA)} com Pix</button><a class="btn sm ghost" href="#/publicar/${e.id}">Editar</a>` : ''}
      ${e.status === 'ajuste' ? `<a class="btn sm buy" href="#/publicar/${e.id}">Corrigir e reenviar</a>` : ''}${e.status === 'aprovado' ? `<a class="btn sm" href="#/livro/${e.id}">Ver na loja</a>` : ''}</div>
      <div id="pix-${e.id}" hidden></div></div></div>`;
    if (lista.some(e => e.status === 'pagamento')) poll = setInterval(async () => {
      if (!location.hash.startsWith('#/meus-livros')) return clearInterval(poll);
      const { data } = await sb().from('envios').select('id,status').eq('autor_uid', u.id);
      if ((data || []).some(x => x.status === 'fila' && lista.find(e => e.id === x.id)?.status === 'pagamento')) { clearInterval(poll); toast('Pagamento confirmado! Seu livro foi para a análise.'); render(); } }, 5000);
    avisoMp();
    const mpc = await mpCard();
    const pagar = p.get('pagar');
    if (pagar) setTimeout(() => { const b = document.querySelector(`[data-pixpub="${pagar}"]`); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300);
    return `<section class="adm aut"><h1>Meus livros publicados</h1>
      <div class="adm-kpis"><div><small>Vendas</small><b>${vendas.length}</b></div><div><small>A receber</small><b>${brl(aReceber)}</b></div><div><small>Já recebido</small><b>${brl(recebido)}</b></div></div>
      <p class="small muted">Você recebe 70% de cada venda. Sem Mercado Pago conectado, a editora repassa por Pix até o dia 10 do mês seguinte.</p>${mpc}
      <div class="adm-acoes"><a class="btn buy" href="#/publicar">+ Publicar um livro</a><a class="btn ghost" href="#/termos-autor">Termos</a></div>
      <div class="adm-lista">${lista.map(item).join('') || '<p class="muted">Você ainda não enviou nenhum livro.</p>'}</div></section>`;
  };

  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-pixpub]'); if (!b) return;
    const id = b.dataset.pixpub; const box = document.getElementById('pix-' + id); const k = 'pixpub:' + id;
    let px = null; try { px = JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { }
    if (!px || new Date(px.expira) < new Date(Date.now() + 60000)) {
      b.disabled = true; const t = b.textContent; b.textContent = 'Gerando o Pix…';
      try { px = await fn({ acao: 'pix', id }); try { sessionStorage.setItem(k, JSON.stringify(px)); } catch { } }
      catch (x) { toast(x.message); b.disabled = false; b.textContent = t; return; }
      b.disabled = false; b.textContent = t;
    }
    const hora = new Date(px.expira).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    box.hidden = false; box.className = 'card pixbox';
    box.innerHTML = `${px.qr ? `<img class="pix-qr" alt="QR Code do Pix" src="data:image/png;base64,${px.qr}">` : ''}<b>Pix copia e cola · ${brl(TAXA)}</b><textarea readonly rows="3" class="pix-cod">${esc(px.codigo)}</textarea>
      <button class="btn buy" type="button" data-copiapix>Copiar código Pix</button><p class="small muted">Cole no app do seu banco em Pix copia e cola. Vale até ${hora}.</p>
      <div class="aguarda"><span class="pulso"></span><div><b>Aguardando o pagamento</b><span class="small muted">Quando o Pix cair, seu livro vai sozinho para a análise.</span></div></div>`;
    box.querySelector('[data-copiapix]').onclick = async () => { try { await navigator.clipboard.writeText(px.codigo); toast('Código copiado! Cole no app do seu banco.'); } catch { const ta = box.querySelector('textarea'); ta.select(); document.execCommand('copy'); toast('Código copiado.'); } };
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // ---------- painel do dono: fila de autores e repasses ----------
  window.__autTem = async () => { const u = await eu(); if (!u) return false; const { count } = await sb().from('envios').select('id', { count: 'exact', head: true }).eq('autor_uid', u.id); return (count || 0) > 0; };
  window.__autFila = async () => { const { count } = await sb().from('envios').select('id', { count: 'exact', head: true }).eq('status', 'fila'); return count || 0; };
  const ORDEM = { fila: 0, ajuste: 1, pagamento: 2, aprovado: 3, recusado: 4 };
  async function painelAutores() {
    const [{ data: es }, { data: vs }] = await Promise.all([sb().from('envios').select('*').order('atualizado', { ascending: false }).limit(200), sb().from('vendas_autor').select('*').is('repassado_em', null)]);
    const lista = (es || []).sort((a, b) => ORDEM[a.status] - ORDEM[b.status]);
    let capas = {}; try { capas = (await fn({ acao: 'dono_capas' })).capas || {}; } catch { }
    const aprov = lista.filter(e => e.status === 'aprovado').map(e => e.id);
    if (aprov.length) { const { data } = await sb().from('books').select('id,cover_path').in('id', aprov); (data || []).forEach(x => { if (x.cover_path) capas[x.id] = 'https://srupdryynsnkqfgzcnqm.supabase.co/storage/v1/object/public/capas/' + x.cover_path; }); }
    const fila = lista.filter(e => e.status === 'fila'), outros = lista.filter(e => e.status !== 'fila');
    const card = e => `<div class="adm-item aut-item" data-envio="${e.id}"><div class="cover">${capas[e.id] ? `<img src="${esc(capas[e.id])}" alt="">` : ''}</div><div class="adm-info"><b>${esc(e.titulo)}</b>
      <div class="small muted">por ${esc(e.autor_nome)} · ${catName(e.cat)}</div>
      <div class="adm-tags">${selo(e.status)}<span>${brl(e.price_cents)}</span><span>${e.paginas || '?'} pág.</span></div>
      ${(e.alertas || []).length ? `<div class="alert small">⚠ ${e.alertas.map(esc).join(' · ')}</div>` : ''}
      <details class="small"><summary>Descrição</summary>${esc(e.descricao)}</details>
      ${e.status === 'fila' ? `<label class="aut-aceite small aut-plagio"><input type="checkbox" data-plagio> <span>Conferi o PDF no CopySpider e não achei plágio</span></label>` : ''}
      <div class="adm-bt"><button class="btn sm" data-aut="ver">Abrir PDF</button>${e.status === 'fila' ? `<button class="btn sm buy" data-aut="aprovar">Aprovar</button><button class="btn sm ghost" data-aut="ajuste">Pedir ajuste</button><button class="btn sm ghost perigo" data-aut="recusar">Recusar</button>` : ''}</div>
      <div class="aut-msg" hidden><textarea rows="3" maxlength="600" placeholder="Explique o que o autor precisa arrumar"></textarea><button class="btn sm buy" data-aut="enviarmsg">Enviar</button></div></div></div>`;
    // repasses: soma por autor, com a chave Pix do envio mais recente
    const porAutor = {}; (vs || []).forEach(x => { (porAutor[x.autor_uid] ||= { total: 0, n: 0 }); porAutor[x.autor_uid].total += x.parte_cents; porAutor[x.autor_uid].n++; });
    const dados = uid => lista.find(e => e.autor_uid === uid) || {};
    const repasses = Object.entries(porAutor).map(([uid, r]) => `<div class="adm-item"><div class="adm-info"><b>${esc(dados(uid).autor_nome || 'Autor')}</b><div class="adm-tags"><span>${r.n} vendas</span><span class="ok">Pagar ${brl(r.total)}</span></div>
      <div class="small">Pix: <b>${esc(dados(uid).pix_chave || '—')}</b></div><div class="adm-bt"><button class="btn sm ghost" data-copiar="${esc(dados(uid).pix_chave || '')}">Copiar chave</button><button class="btn sm buy" data-repasse="${uid}">Já paguei</button></div></div></div>`).join('');
    return `<section class="adm aut"><p><a href="#/admin">← Painel</a></p><h1>Autores</h1>
      <div class="adm-kpis"><div><small>Na fila</small><b>${fila.length}</b></div><div><small>Na loja</small><b>${lista.filter(e => e.status === 'aprovado').length}</b></div><div><small>A repassar</small><b>${brl(Object.values(porAutor).reduce((s, r) => s + r.total, 0))}</b></div></div>
      <p class="small muted">Link para divulgar: <b>editoradigital.github.io/#/publicar</b></p>
      <h3 class="grp">Para analisar <span>${fila.length}</span></h3><div class="adm-lista">${fila.map(card).join('') || '<p class="muted">Nenhum livro esperando análise.</p>'}</div>
      ${repasses ? `<h3 class="grp">Repasses <span>70% das vendas</span></h3><div class="adm-lista">${repasses}</div>` : ''}
      ${outros.length ? `<h3 class="grp">Outros envios <span>${outros.length}</span></h3><div class="adm-lista">${outros.map(card).join('')}</div>` : ''}</section>`;
  }
  const adminOrig = R.admin;
  R.admin = async (p, sub, id) => sub === 'autores' ? (soDono() ? painelAutores() : '') : adminOrig(p, sub, id);

  document.addEventListener('click', async ev => {
    const cp = ev.target.closest('[data-copiar]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copiar); toast('Chave Pix copiada.'); } catch { toast(cp.dataset.copiar); } return; }
    const rp = ev.target.closest('[data-repasse]');
    if (rp) { if (!confirm('Confirma que já pagou este autor pelo Pix? As vendas dele ficam marcadas como pagas.')) return;
      try { await fn({ acao: 'dono_repasse', autor: rp.dataset.repasse }); toast('Repasse marcado como pago.'); render(); } catch (x) { toast(x.message); } return; }
    const b = ev.target.closest('[data-aut]'); if (!b) return;
    const box = b.closest('[data-envio]'); const id = box.dataset.envio; const a = b.dataset.aut;
    if (a === 'ver') { const w = window.open('', '_blank'); try { const r = await fn({ acao: 'dono_ver', id }); if (w) w.location = r.pdf; else location.href = r.pdf; } catch (x) { if (w) w.close(); toast(x.message); } return; }
    if (a === 'aprovar') { const pl = box.querySelector('[data-plagio]'); if (pl && !pl.checked) { toast('Abra o PDF, confira no CopySpider e marque a caixa antes de aprovar.'); pl.focus(); return; }
      if (!confirm('Aprovar e colocar este livro na loja?')) return; b.disabled = true; b.textContent = 'Publicando…';
      try { await fn({ acao: 'dono_aprovar', id }); toast('Livro aprovado e na loja!'); render(); } catch (x) { toast(x.message); b.disabled = false; b.textContent = 'Aprovar'; } return; }
    if (a === 'ajuste' || a === 'recusar') { const m = box.querySelector('.aut-msg'); m.hidden = false; m.dataset.tipo = a; const ta = m.querySelector('textarea');
      ta.placeholder = a === 'ajuste' ? 'Explique o que o autor precisa arrumar' : 'Explique por que o livro foi recusado'; ta.focus(); return; }
    if (a === 'enviarmsg') { const m = box.querySelector('.aut-msg'); const msg = m.querySelector('textarea').value.trim(); if (msg.length < 5) return toast('Escreva a mensagem para o autor.');
      b.disabled = true; try { await fn({ acao: m.dataset.tipo === 'ajuste' ? 'dono_ajuste' : 'dono_recusar', id, msg }); toast('Mensagem enviada ao autor.'); render(); } catch (x) { toast(x.message); b.disabled = false; } }
  });

  // ---------- termos para autores ----------
  R['termos-autor'] = async () => `<section class="card legal"><h1>Termos para autores</h1>
  <p class="small muted">Versão de ${TERMOS_VER}. Ao marcar a caixa na hora de publicar, você aceita estes termos.</p>
  <h2>1. Quem pode publicar</h2><p>Maiores de 18 anos, com conta na Editora Digital. Livros feitos com ajuda de inteligência artificial são aceitos, desde que revisados por você e com conteúdo útil.</p>
  <h2>2. Plágio e direitos autorais</h2><p>Ao publicar, você declara que:</p><ul><li>escreveu o livro ou tem autorização por escrito de quem escreveu para vendê-lo;</li><li>o texto, as imagens e a capa não copiam obra de outra pessoa sem permissão;</li><li>trechos de outros autores aparecem só como citação curta, com o nome da fonte;</li><li>se usou inteligência artificial, conferiu que o texto não reproduz obras de outras pessoas.</li></ul>
  <p>Antes de aprovar, a Editora Digital pode conferir o livro com programas que detectam plágio.</p>
  <p>Se o livro for plágio ou desrespeitar direitos de outra pessoa, <b>a responsabilidade é sua</b>, pela Lei de Direitos Autorais (Lei 9.610/1998) e pelo Código Penal (art. 184). Se a Editora Digital for cobrada por isso, você deve ressarcir o que ela pagar, como indenizações, custas e reembolsos aos compradores.</p>
  <p>Nesse caso, a Editora Digital tira o livro da loja, pode segurar os repasses ainda não pagos daquele livro, até o valor dos reembolsos e prejuízos comprovados, e pode bloquear a sua conta de autor. A taxa de publicação não é devolvida.</p>
  <h2>3. Requisitos do livro</h2><ul><li>PDF com no mínimo ${MIN_PAG} páginas e texto de verdade (não escaneado), até 30 MB.</li><li>Título, descrição de pelo menos 80 letras e capa.</li><li>Nada de conteúdo sexual, ódio, violência, golpes ou qualquer coisa ilegal.</li></ul>
  <h2>4. Taxa de publicação</h2><p>R$ 5,00 por livro, pagos no Pix, para enviar à análise. Se pedirmos ajuste, você corrige e reenvia sem pagar de novo. Se o livro for recusado por desrespeitar estes termos, a taxa não é devolvida.</p>
  <h2>5. Preço e divisão</h2><p>Você escolhe o preço, entre ${brl(PRECO_MIN)} e ${brl(PRECO_MAX)}. De cada venda, <b>70% do preço são seus</b> e 30% ficam com a Editora Digital, que cobre loja, pagamentos, hospedagem e divulgação.</p>
  <h2>6. Quando e como você recebe</h2><ul><li><b>Por Pix:</b> somamos as suas vendas do mês e pagamos até o dia 10 do mês seguinte, na chave Pix que você informou. Exemplo: vendas de dezembro são pagas até 10 de janeiro.</li><li><b>Pelo Mercado Pago:</b> quando a opção estiver liberada e você conectar a sua conta, os 70% caem direto no seu Mercado Pago a cada venda, divididos pelo próprio Mercado Pago, nos prazos de liberação dele.</li><li><b>Reembolsos:</b> se um comprador tiver direito a reembolso, como a desistência em até 7 dias prevista no Código de Defesa do Consumidor (art. 49), aquela venda é descontada do seu repasse.</li><li>Mantenha a sua chave Pix correta. Você é responsável por declarar seus ganhos e pagar seus impostos.</li></ul>
  <h2>7. Denúncias e remoção</h2><p>Quem achar que um livro copia a sua obra pode avisar a Editora Digital. Enquanto conferimos, o livro pode sair da loja e os repasses dele ficam parados. A Editora Digital também pode tirar da loja livros que desrespeitem estes termos.</p>
  <h2>8. Seus direitos sobre o livro</h2><p>O livro continua sendo seu, e você pode vendê-lo em outros lugares. Você autoriza a Editora Digital, sem exclusividade e enquanto o livro estiver na loja, a vendê-lo, mostrar a capa, a descrição e trechos para divulgação, e a ler o texto em voz para os compradores. Você pode pedir para tirar o livro da loja a qualquer momento; quem já comprou continua com acesso.</p>
  <h2>9. Seus dados</h2><p>Usamos seu e-mail, o nome na loja e a sua chave Pix só para publicar, vender e pagar os seus livros e para cumprir a lei (LGPD, Lei 13.709/2018). O nome na loja aparece para o público; a chave Pix e o e-mail não. Você pode pedir para ver, corrigir ou apagar seus dados, menos o que a lei manda guardar, como o registro das vendas.</p>
  <h2>10. Mudanças e lei aplicável</h2><p>Se estes termos mudarem, a nova versão vale para os envios feitos depois da data dela. Valem as leis do Brasil.</p></section>`;
})();
