// Extras da loja: calculadoras, progresso de leitura, certificado e aviso de nova versão do livro.
(function () {
  const F = window.Ferramentas; if (!F) return;
  const st = document.createElement('style'); st.textContent = F.CSS; document.head.appendChild(st);
  const lsg = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const lss = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };

  // ---------- calculadoras ----------
  R.ferramenta = async (p, id) => {
    if (!id || !F.FERR[id]) return `<section class="ferr-lista"><h1>Calculadoras grátis</h1><p class="muted">Ferramentas para tomar decisão com número na mão. De graça.</p>
      <div class="ferr-cards">${Object.entries(F.FERR).map(([k, f]) => `<a class="card ferr-card" href="#/ferramenta/${k}"><b>${esc(f.curto)}</b><span class="small muted">${esc(f.sobre)}</span></a>`).join('')}</div></section>`;
    const f = F.FERR[id]; const b = await book(f.livro).catch(() => null);
    setTimeout(() => F.montar(document.getElementById('ferrbox'), id, b && b.status === 'published' ? x => '#/livro/' + x : null), 0);
    return `<section class="ferr-pag"><h1>${esc(f.titulo)}</h1><p class="muted">${esc(f.sobre)}</p><div class="card" id="ferrbox"></div>
      <p class="small"><a href="#/ferramenta">Ver todas as calculadoras</a></p></section>`;
  };
  // link da calculadora na página do livro
  const ligarLivro = () => {
    const m = location.hash.match(/^#\/livro\/([^/?]+)/); if (!m) return;
    const t = F.porLivro(decodeURIComponent(m[1])); const sobre = document.querySelector('.p-sobre');
    if (!t || !sobre || document.querySelector('.ferr-atalho')) return;
    sobre.insertAdjacentHTML('beforebegin', `<a class="ferr-atalho card" href="#/ferramenta/${t[0]}"><b>Calculadora grátis: ${esc(t[1].curto)}</b><span class="small muted">Faça a conta com os seus números antes de comprar.</span></a>`);
  };

  // ---------- progresso, certificado e nova versão ----------
  // chamado pelo leitor (livro completo) depois que as páginas aparecem
  window.Progresso = {
    iniciar(el, b, total) {
      const k = 'prog:' + b.id; const salvo = lsg(k, null);
      lss('ver:' + b.id, b.pdfAsset || '');
      const info = document.getElementById('lerinfo');
      const barra = document.createElement('div'); barra.className = 'prog-barra'; barra.innerHTML = '<i></i>';
      el.before(barra);
      if (salvo && salvo.pg > 1 && salvo.pct < 97) {
        const bt = document.createElement('button'); bt.className = 'btn sm prog-cont'; bt.textContent = `Continuar da página ${salvo.pg}`;
        bt.onclick = () => { const c = el.querySelectorAll('canvas.pagina')[salvo.pg - 1]; if (c) c.scrollIntoView({ behavior: 'smooth' }); bt.remove(); };
        barra.after(bt);
      }
      let ult = 0;
      const medir = () => {
        if (!document.body.contains(el)) { removeEventListener('scroll', medir); return; }
        const cs = el.querySelectorAll('canvas.pagina'); if (!cs.length) return;
        let pg = 1; const meio = innerHeight * 0.45;
        cs.forEach((c, i) => { if (c.getBoundingClientRect().top < meio) pg = i + 1; });
        const pct = Math.min(100, Math.round(pg / total * 100));
        barra.firstChild.style.width = pct + '%';
        if (info) info.textContent = `Página ${pg} de ${total} · ${pct}% lido`;
        const ant = lsg(k, { pct: 0 });
        if (pg !== ult) { ult = pg; lss(k, { pg, pct, max: Math.max(pct, ant.max || 0), t: Date.now() }); }
        if (pct >= 97 && !document.getElementById('certbox')) certificado(el, b);
      };
      addEventListener('scroll', medir, { passive: true }); setTimeout(medir, 300);
      if (salvo && (salvo.max || 0) >= 97) setTimeout(() => certificado(el, b), 500);
    }
  };
  function certificado(el, b) {
    if (document.getElementById('certbox')) return;
    el.insertAdjacentHTML('afterend', `<div class="card cert" id="certbox"><b>Parabéns, você terminou o livro!</b><p class="small muted">Gere o seu certificado de leitura.</p>
      <form id="fcert" class="cert-form"><input name="nome" maxlength="60" placeholder="Seu nome no certificado" required><button class="btn buy sm">Gerar certificado</button></form></div>`);
    document.getElementById('fcert').addEventListener('submit', e => { e.preventDefault(); const nome = e.target.nome.value.trim(); if (nome) gerarCert(nome, b); });
  }
  function gerarCert(nome, b) {
    const W = 1600, H = 1130, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b0f2a'); gr.addColorStop(.55, '#2a1260'); gr.addColorStop(1, '#0f3b55');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f5c400'; g.lineWidth = 6; g.strokeRect(40, 40, W - 80, H - 80); g.lineWidth = 2; g.strokeRect(58, 58, W - 116, H - 116);
    g.textAlign = 'center'; g.fillStyle = '#6ff3ff'; g.font = '600 34px Georgia, serif'; g.fillText('EDITORA DIGITAL', W / 2, 170);
    g.fillStyle = '#fff'; g.font = '700 84px Georgia, serif'; g.fillText('Certificado de Leitura', W / 2, 290);
    g.font = '32px Georgia, serif'; g.fillStyle = '#d9d6ff'; g.fillText('Certificamos que', W / 2, 400);
    let s = 92; g.font = `italic 700 ${s}px Georgia, serif`; while (g.measureText(nome).width > W - 260 && s > 40) { s -= 4; g.font = `italic 700 ${s}px Georgia, serif`; }
    g.fillStyle = '#f5c400'; g.fillText(nome, W / 2, 520);
    g.font = '32px Georgia, serif'; g.fillStyle = '#d9d6ff'; g.fillText('concluiu a leitura do livro', W / 2, 610);
    s = 64; g.font = `700 ${s}px Georgia, serif`; while (g.measureText(b.title).width > W - 260 && s > 30) { s -= 4; g.font = `700 ${s}px Georgia, serif`; }
    g.fillStyle = '#fff'; g.fillText(b.title, W / 2, 710);
    const d = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    g.font = '28px Georgia, serif'; g.fillStyle = '#b8b4e6'; g.fillText(`${b.pages ? b.pages + ' páginas · ' : ''}${d}`, W / 2, 800);
    g.strokeStyle = '#6ff3ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 220, 930); g.lineTo(W / 2 + 220, 930); g.stroke();
    g.fillStyle = '#d9d6ff'; g.font = '26px Georgia, serif'; g.fillText('Editora Digital · editoradigital.github.io', W / 2, 975);
    c.toBlob(bl => { const u = URL.createObjectURL(bl); const a = document.createElement('a'); a.href = u; a.download = 'Certificado - ' + b.title + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); toast('Certificado salvo! Compartilhe nas redes.'); }, 'image/png');
  }
  // biblioteca: barra de progresso e selo de nova versão
  async function decorarBiblioteca() {
    const itens = document.querySelectorAll('.bib .book, .lib-item'); if (!itens.length) return;
    for (const it of itens) {
      if (it.dataset.dec) continue; it.dataset.dec = '1';
      const a = it.querySelector('a[href^="#/ler/"]'); if (!a) continue; const id = decodeURIComponent(a.getAttribute('href').slice(6));
      const pr = lsg('prog:' + id, null);
      if (pr) { const tx = (pr.max || pr.pct) >= 97 ? 'Lido' : `${pr.pct}% lido`; a.textContent = (pr.max || pr.pct) >= 97 ? 'Ler de novo' : 'Continuar';
        it.querySelector('.acoes')?.insertAdjacentHTML('beforebegin', `<div class="prog-mini"><i style="width:${Math.min(100, pr.max || pr.pct)}%"></i></div><span class="small muted">${tx}</span>`); }
      const visto = lsg('ver:' + id, null);
      if (visto != null) { const b = await book(id).catch(() => null); if (b && b.pdfAsset && b.pdfAsset !== visto) it.querySelector('strong, b')?.insertAdjacentHTML('afterend', ' <span class="selo-novo">Nova versão</span>'); }
    }
  }
  // olhinho para ver a senha
  const OLHO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const OLHO_X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';
  function olhinhos() {
    document.querySelectorAll('input[type=password]:not([data-olho])').forEach(i => {
      i.dataset.olho = '1'; const w = document.createElement('span'); w.className = 'senha-wrap'; i.parentNode.insertBefore(w, i); w.appendChild(i);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'olho'; b.setAttribute('aria-label', 'Mostrar a senha'); b.innerHTML = OLHO; w.appendChild(b);
      b.addEventListener('click', () => { const ver = i.type === 'password'; i.type = ver ? 'text' : 'password'; b.innerHTML = ver ? OLHO_X : OLHO; b.setAttribute('aria-label', ver ? 'Esconder a senha' : 'Mostrar a senha'); i.focus(); });
    });
    const r = document.getElementById('resq'); if (r && !r.value) { try { const e = sessionStorage.getItem('esq-email'); if (e) { r.value = e; sessionStorage.removeItem('esq-email'); } } catch { } }
  }
  new MutationObserver(() => { ligarLivro(); decorarBiblioteca(); olhinhos(); }).observe(document.getElementById('app'), { childList: true });

  // vitrine "Só aqui" na página inicial
  const IC = {
    voz: '<path d="M3 10.5v3a1 1 0 0 0 1 1h3l9 4.5V5L7 9.5H4a1 1 0 0 0-1 1z"/><path d="M19 9.5a3.6 3.6 0 0 1 0 5"/><path d="M21.2 7.3a6.8 6.8 0 0 1 0 9.4"/>',
    calc: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8 6.5h8"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/>',
    cert: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21.5l5-2.5 5 2.5-1.5-8"/><path d="m10 9 1.4 1.4L14 7.8"/>',
    vivo: '<path d="M20 11a8 8 0 0 0-14.7-4.3L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.7 4.3L21 15"/><path d="M21 20v-5h-5"/>'
  };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  window.novidadesHtml = () => `<section class="so-aqui"><div class="sa-tit">Só aqui na Editora Digital<span>Recursos que você não encontra em loja comum</span></div><div class="sa-trilho">
    <a class="sa-card" href="#/ler/o-filho-pobre"><i class="sa-ic">${svg(IC.voz)}</i><b>Ouça antes de comprar</b><span>Amostra grátis do 1º capítulo, com leitura em voz alta.</span><em>Ouvir uma amostra ›</em></a>
    <a class="sa-card" href="#/ferramenta"><i class="sa-ic">${svg(IC.calc)}</i><b>Calculadoras grátis</b><span>Custo da arroba, do leite, da saca, da horta e juros compostos.</span><em>Fazer uma conta ›</em></a>
    <a class="sa-card" href="#/catalogo"><i class="sa-ic">${svg(IC.cert)}</i><b>Certificado de leitura</b><span>Terminou o livro? Gere seu certificado com seu nome.</span><em>Escolher um livro ›</em></a>
    <a class="sa-card" href="#/conta"><i class="sa-ic">${svg(IC.vivo)}</i><b>Livro sempre atualizado</b><span>Comprou uma vez, recebe as novas versões de graça.</span><em>Minha biblioteca ›</em></a>
  </div></section>`;

  const css = document.createElement('style');
  css.textContent = `.ferr-pag,.ferr-lista{max-width:720px;margin:0 auto}.ferr-cards{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
.ferr-card{display:grid;gap:6px;text-decoration:none;color:inherit}.ferr-atalho{display:grid;gap:4px;text-decoration:none;color:inherit;border:2px solid #1fa855!important;margin-top:14px}
.prog-barra{height:6px;border-radius:9px;background:rgba(127,127,127,.25);overflow:hidden;margin:6px 0 10px}.prog-barra i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .3s}
.prog-cont{margin:0 0 10px}.prog-mini{height:5px;border-radius:9px;background:rgba(127,127,127,.25);overflow:hidden;margin:6px 0 2px}.prog-mini i{display:block;height:100%;background:linear-gradient(90deg,#7c3aed,#06b6d4)}
.selo-novo{display:inline-block;font-size:.7rem;font-weight:800;background:#f5c400;color:#111;border-radius:999px;padding:2px 8px;vertical-align:middle}
.so-aqui{margin:18px 0 8px}.sa-tit{font-weight:800;font-size:1.25rem;margin:0 2px 10px;display:grid}.sa-tit span{font-weight:500;font-size:.85rem;opacity:.7}
.sa-trilho{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(220px,78%);gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;scrollbar-width:none}.sa-trilho::-webkit-scrollbar{display:none}
@media(min-width:900px){.sa-trilho{grid-auto-flow:row;grid-template-columns:repeat(4,1fr)}}
.sa-card{scroll-snap-align:start;display:grid;gap:6px;align-content:start;padding:16px;border-radius:18px;text-decoration:none;color:#fff;background:linear-gradient(140deg,#1b1546,#2a1260 55%,#0f3b55);border:1px solid rgba(140,120,255,.35);box-shadow:0 10px 24px rgba(20,10,60,.25)}
.sa-card b{font-size:1.05rem}.sa-card span{font-size:.86rem;opacity:.82}.sa-card em{font-style:normal;font-weight:700;color:#6ff3ff;font-size:.88rem;margin-top:4px}
.sa-ic{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:rgba(111,243,255,.12);color:#6ff3ff}.sa-ic svg{width:26px;height:26px}
.senha-wrap{position:relative;display:block}.senha-wrap input{width:100%;padding-right:48px!important;box-sizing:border-box}.olho{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:40px;height:40px;display:grid;place-items:center;border:0;background:transparent;color:inherit;opacity:.75;cursor:pointer;border-radius:10px}.olho:hover{opacity:1}.rec-bt{display:inline-flex;margin-top:8px}
.cert{margin:16px 0;text-align:center;border:2px solid #f5c400}.cert-form{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:8px}.cert-form input{flex:1 1 200px;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit}`;
  document.head.appendChild(css);
})();
