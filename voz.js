// Voz grátis do próprio aparelho (Web Speech API): leitura do livro e das descrições.
(function () {
  const S = window.speechSynthesis;
  const ok = !!(S && window.SpeechSynthesisUtterance);
  const MEGA = '<svg class="ic-mega" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5v3a1 1 0 0 0 1 1h3l9 4.5V5L7 9.5H4a1 1 0 0 0-1 1z"/><path d="M7.5 14.5 9 19.5h2.6l-1.1-4.2"/><path d="M19 9.5a3.6 3.6 0 0 1 0 5"/><path d="M21.2 7.3a6.8 6.8 0 0 1 0 9.4"/></svg>';
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 5.5v13M15 5.5v13"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5.5v13"/><path d="M18 5.5v13L9 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 5.5v13"/><path d="M6 5.5v13L15 12z"/></svg>',
    seguir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v13"/><path d="M7 12.5 12 17.5l5-5"/><path d="M5 20.5h14"/></svg>'
  };
  const VEL = [0.8, 1, 1.15, 1.3, 1.5, 1.75, 2];
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };

  // ---------- escolha automática da voz masculina em português ----------
  let vozP = null;
  function vozes() {
    if (!ok) return Promise.resolve([]);
    const v = S.getVoices(); if (v.length) return Promise.resolve(v);
    return new Promise(r => { let feito = false; const fim = () => { if (feito) return; feito = true; r(S.getVoices()); };
      S.addEventListener('voiceschanged', fim, { once: true }); setTimeout(fim, 1500); });
  }
  const MASC = /\b(daniel|felipe|ricardo|antonio|ant[oô]nio|fabio|f[aá]bio|thiago|tiago|luciano|marcos|paulo|jo[aã]o|pedro|duarte|cristiano|humberto|henrique|julio|j[uú]lio|donato|valerio|val[eé]rio|nicolau|reed|eddy|rocko|grandpa|male|masculin[oa]|homem)\b|pt-br-x-ptd|pt-br-x-ptz|ptd-|#male/i;
  const FEM = /\b(luciana|francisca|maria|vit[oó]ria|joana|fernanda|raquel|helo[ií]sa|thalita|leila|manuela|yara|elza|brenda|giovanna|leticia|let[ií]cia|camila|female|feminin[oa]|mulher|flo|sandy|shelley|grandma|catarina|ines|in[eê]s|joana|google portugu[eê]s do brasil)\b|pt-br-x-afs|pt-br-x-pte|#female/i;
  function nota(v) {
    const lang = (v.lang || '').toLowerCase().replace('_', '-'); const nome = v.name + ' ' + (v.voiceURI || '');
    if (!lang.startsWith('pt')) return -1;
    let p = lang === 'pt-br' ? 40 : 20;
    if (MASC.test(nome)) p += 30; else if (FEM.test(nome)) p -= 25;
    if (/premium|enhanced|melhorad|neural|natural|online/i.test(nome)) p += 8;
    if (v.localService) p += 3;
    return p;
  }
  const ptVozes = vs => vs.map(v => [nota(v), v]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const tipo = v => { const n = v.name + ' ' + (v.voiceURI || ''); return MASC.test(n) ? 'masculina' : FEM.test(n) ? 'feminina' : ''; };
  let vozCache = null; // voz já escolhida, para falar na hora do toque (sem esperar)
  function escolherVoz() {
    return vozP ||= vozes().then(vs => { const c = ptVozes(vs); const salva = ls.get('voz:nome', ''); return vozCache = c.find(v => v.name === salva) || c[0] || null; });
  }
  function trocarVoz(nome) { ls.set('voz:nome', nome); vozP = null; escolherVoz(); }
  if (ok) { escolherVoz(); try { S.addEventListener('voiceschanged', () => { vozP = null; escolherVoz(); }); } catch { } }

  // ---------- voz natural da loja (Google), com áudio salvo por parágrafo ----------
  // Liga sozinha quando a chave do Google estiver no Supabase; até lá usa a voz do celular.
  const FN = 'https://srupdryynsnkqfgzcnqm.supabase.co/functions/v1/voz-google';
  const PK = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ';
  const aud = new Audio(); aud.preload = 'auto';
  const MUDO = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABgAAAykAWlpaWlpaWlpaWlpaWlpaWnt7e3t7e3t7e3t7e3t7e3t7nJycnJycnJycnJycnJycnL29vb29vb29vb29vb29vb293t7e3t7e3t7e3t7e3t7e3t7/////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCowAAAAAAAAMpso+sIAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=';
  let nuvem = (() => { try { const v = sessionStorage.getItem('voz:nuvem'); return v == null ? null : v === '1'; } catch { return null; } })();
  const nuvemQuer = () => ls.get('voz:usarNuvem', true);
  if (nuvem == null) fetch(FN, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json' }, body: '{"ping":true}' })
    .then(r => r.json()).then(j => { nuvem = !!j.ligado; try { sessionStorage.setItem('voz:nuvem', nuvem ? '1' : '0'); } catch { } }).catch(() => { nuvem = false; });
  const usarNuvem = () => nuvem === true && nuvemQuer();
  function destravar() { try { aud.src = MUDO; const p = aud.play(); p && p.catch(() => { }); } catch { } } // precisa ser dentro do toque
  const urls = new Map();
  async function urlDe(livro, texto, tipo) {
    const k = tipo + '|' + texto; if (urls.has(k)) return urls.get(k);
    const pr = (async () => {
      let tk = ''; try { tk = (await window.__sb.auth.getSession()).data.session?.access_token || ''; } catch { }
      const r = await fetch(FN, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) }, body: JSON.stringify({ livro, texto, tipo }) });
      const j = await r.json().catch(() => ({})); if (!j.url) throw new Error(j.motivo || 'sem audio'); return j.url; })();
    urls.set(k, pr); pr.catch(() => urls.delete(k)); return pr;
  }
  // blocos de até ~1200 letras (limite do Google por pedido)
  function blocos(t) { const out = []; let cur = ''; for (const f of trechos(t)) { if ((cur + ' ' + f).length > 1200 && cur) { out.push(cur); cur = f; } else cur = (cur + ' ' + f).trim(); } if (cur) out.push(cur); return out; }
  // toca uma lista de blocos pela voz da loja; se falhar, chama reserva() (voz do celular)
  function tocarNuvem(livro, tipo, lista, rate, aoFim, reserva) {
    const minha = ++ficha; let i = 0;
    const prox = async () => {
      if (minha !== ficha) return; if (i >= lista.length) return aoFim && aoFim();
      let u; try { u = await urlDe(livro, lista[i], tipo); } catch { if (minha === ficha) reserva(i); return; }
      if (minha !== ficha) return;
      if (lista[i + 1]) urlDe(livro, lista[i + 1], tipo).catch(() => { });
      aud.onended = () => { if (minha !== ficha) return; i++; prox(); };
      aud.onerror = () => { if (minha === ficha) reserva(i); };
      aud.src = u; aud.playbackRate = rate || 1; try { await aud.play(); } catch { if (minha === ficha) reserva(i); }
    };
    prox(); return minha;
  }

  // ---------- fala com fila de trechos curtos (o Android corta falas longas) ----------
  function trechos(t) {
    const fr = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?…:;])\s+/); const out = []; let cur = '';
    for (let f of fr) {
      while (f.length > 200) { const i = f.lastIndexOf(',', 180) > 60 ? f.lastIndexOf(',', 180) + 1 : f.lastIndexOf(' ', 180); out.push((cur + ' ' + f.slice(0, i)).trim()); cur = ''; f = f.slice(i).trim(); }
      if ((cur + ' ' + f).length > 180 && cur) { out.push(cur); cur = f; } else cur = (cur + ' ' + f).trim();
    }
    if (cur) out.push(cur); return out.filter(x => /[\p{L}\p{N}]/u.test(x));
  }
  let ficha = 0; // muda a cada parada: falas antigas não continuam
  function parar() { ficha++; try { aud.pause(); aud.onended = aud.onerror = null; } catch { } if (ok) S.cancel(); if (atual && atual.aoParar) atual.aoParar(); atual = null; }
  let atual = null;
  // Fala JÁ, dentro do toque (o celular bloqueia fala que começa depois de esperar).
  // Se o aparelho "engasgar" e não começar em 1,2 s, tenta de novo sozinho.
  function falarTrechos(lista, rate, aoFim, aoTrecho) {
    const v = vozCache; const minha = ++ficha;
    if (ok && (S.speaking || S.pending)) S.cancel();
    let i = 0;
    const prox = (tentativa = 0) => {
      if (minha !== ficha) return;
      if (i >= lista.length) return aoFim && aoFim();
      const u = new SpeechSynthesisUtterance(lista[i]); u.lang = v ? v.lang : 'pt-BR'; if (v) u.voice = v; u.rate = rate || 1;
      let comecou = false; u.onstart = () => { comecou = true; };
      const k = i; u.onend = () => { comecou = true; if (minha !== ficha) return; i = k + 1; prox(); };
      u.onerror = e => { comecou = true; if (minha !== ficha) return; if (e.error === 'interrupted' || e.error === 'canceled') return; i = k + 1; prox(); };
      aoTrecho && aoTrecho(k);
      try { if (S.paused) S.resume(); } catch { }
      S.speak(u);
      if (tentativa < 2) setTimeout(() => { if (!comecou && minha === ficha && i === k) { u.onend = u.onerror = null; S.cancel(); try { S.resume(); } catch { } prox(tentativa + 1); } }, 1200);
    };
    prox(); return minha;
  }


  // ---------- botão simples: ouvir um texto (descrição) ----------
  function falar(texto, btn, livro) {
    if (atual && atual.btn === btn) return parar();
    parar(); if (!String(texto || '').trim()) return aviso('Sem texto para ouvir.');
    if (!ok && !(livro && usarNuvem())) return aviso('Seu aparelho não tem voz disponível neste navegador.');
    const sessao = { btn, aoParar: () => btn && btn.classList.remove('falando') }; atual = sessao; btn && btn.classList.add('falando');
    const fim = () => { if (atual === sessao) { atual = null; btn && btn.classList.remove('falando'); } };
    const vel = ls.get('voz:vel', 1);
    if (livro && usarNuvem()) { destravar(); const lista = blocos(texto);
      return tocarNuvem(livro, 'desc', lista, vel, fim, i => ok ? falarTrechos(trechos(lista.slice(i).join(' ')), vel, fim) : fim()); }
    falarTrechos(trechos(texto), vel, fim);
  }
  const aviso = m => { try { toast(m); } catch { console.log(m); } };

  // ---------- texto do PDF ----------
  async function linhasDaPagina(doc, n) {
    const pg = await doc.getPage(n); const tc = await pg.getTextContent(); const its = [];
    for (const it of tc.items) { if (!it.str || !it.str.trim()) { if (it.str === ' ' && its.length) its[its.length - 1].s += ' '; continue; }
      its.push({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || it.height || 10 }); }
    its.sort((a, b) => (Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x));
    const ls2 = [];
    for (const it of its) { const l = ls2[ls2.length - 1];
      if (l && Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.3)) { const gap = it.x - l.r; l.t += (gap > it.h * 0.15 && !/\s$/.test(l.t) && !/^\s/.test(it.s) ? ' ' : '') + it.s; l.r = Math.max(l.r, it.x + it.w); }
      else ls2.push({ t: it.s, x: it.x, r: it.x + it.w, y: it.y, h: it.h }); }
    return ls2.map(l => ({ ...l, t: l.t.replace(/\s+/g, ' ').trim() })).filter(l => l.t
      && !/^\d{1,4}$/.test(l.t) && !/Licenciado para|^Editora Digital - [A-Z0-9]{8}$/.test(l.t));
  }
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const semNum = s => norm(s).replace(/^(capitulo|cap|parte|encruzilhada|licao|aula|modulo)?\s*\d+\s*/, '').trim();
  const NAO_CAP = /^(introdu|abertura|pref[aá]cio|apresenta|pr[oó]logo|nota|dedicat|agradec|como usar|antes de come)/i;

  // pages: [[linhas da pág 1], ...]. Devolve parágrafos {t, pg} e a última página da amostra.
  function montar(pages, previa) {
    // rodapés/cabeçalhos que se repetem em muitas páginas (ex.: "Foco Total 12")
    const cont = {}; pages.forEach(L => new Set(L.map(l => norm(l.t).replace(/\d+/g, '').trim())).forEach(k => { if (k) cont[k] = (cont[k] || 0) + 1; }));
    const lim = Math.max(3, pages.length * 0.4);
    const P = pages.map(L => L.filter(l => (cont[norm(l.t).replace(/\d+/g, '').trim()] || 0) < lim));
    const flat = []; P.forEach((L, p) => L.forEach((l, i) => flat.push({ p, i, l })));
    const casa = (t, alvo) => { const n = semNum(t); if (n.length < 4 || t.length > 90) return false;
      return [alvo, ...alvo.split(/\s+[—–-]\s+/)].map(semNum).filter(x => x.length >= 4).some(a => n === a || (n.length >= 14 && a.startsWith(n)) || (a.length >= 14 && n.startsWith(a.slice(0, 18)))); };
    let ini = 0, fimK = flat.length; // índices em flat
    const kSum = flat.findIndex(f => /^sum[aá]rio$/i.test(f.l.t));
    if (kSum >= 0) {
      const ent = []; let k = kSum + 1;
      for (; k < flat.length; k++) { const t = flat[k].l.t.replace(/(\s*\.\s*){3,}.*$/, '').replace(/\s+\d+$/, '').trim(); if (!t) continue;
        if (ent.length && casa(t, ent[0])) break; ent.push(t); if (ent.length > 80) { k = kSum + 1; break; } }
      if (k < flat.length && ent.length) {
        ini = k;
        const caps = ent.filter(t => !NAO_CAP.test(t));
        if (previa && caps.length >= 2) {
          let k1 = flat.findIndex((f, j) => j >= ini && casa(f.l.t, caps[0]));
          if (k1 >= 0) { const k2 = flat.findIndex((f, j) => j > k1 && casa(f.l.t, caps[1])); if (k2 > 0) { fimK = k2; while (fimK > k1 + 1 && /^(cap[ií]tulo|parte|encruzilhada|li[cç][aã]o|aula|m[oó]dulo)\s*\d+\s*$/i.test(flat[fimK - 1].l.t)) fimK--; } }
        }
      }
    }
    const paras = []; let cur = null;
    const fecha = () => { if (cur && cur.t.trim()) paras.push(cur); cur = null; };
    const dims = P.map(L => { if (!L.length) return null; const esq = Math.min(...L.map(l => l.x)), dir = Math.max(...L.map(l => l.r)); return { dir, larg: Math.max(1, dir - esq) }; });
    for (let k = ini; k < fimK; k++) {
      const { p, i, l } = flat[k]; const L = P[p]; const d = dims[p];
      if (i === 0 && cur && /[.!?…"”]$/.test(cur.t)) fecha();
      if (/©|CNPJ|todos os direitos/i.test(l.t)) continue;
      let t = l.t; const letras = t.replace(/[^\p{L}]/gu, '');
      if (letras.length > 3 && letras === letras.toUpperCase()) t = t.charAt(0) + t.slice(1).toLowerCase(); // títulos em caixa alta
      const ant = L[i - 1]; const salto = ant && (ant.y - l.y) > l.h * 1.9;
      if (!cur || salto) { fecha(); cur = { t: '', pg: p + 1 }; }
      if (/-$/.test(cur.t) && /^\p{Ll}/u.test(t)) cur.t = cur.t.slice(0, -1) + t; else cur.t += (cur.t ? ' ' : '') + t;
      const curta = l.r < d.dir - d.larg * 0.12; if (curta || /^\s*[•\-–]\s/.test(L[i + 1]?.t || '')) fecha();
    }
    fecha();
    let fimPg = pages.length;
    if (fimK < flat.length) { const f = flat[fimK]; fimPg = f.i <= 2 ? Math.max(1, f.p) : f.p + 1; }
    return { paras: paras.filter(x => /[\p{L}]{2}/u.test(x.t)), fim: fimPg };
  }
  async function extrair(doc, ate) { const out = []; for (let n = 1; n <= Math.min(ate || doc.numPages, doc.numPages); n++) out.push(await linhasDaPagina(doc, n)); return out; }

  // ---------- player do leitor ----------
  function player({ bar, el, doc, livro, previa, precoTxt, pronto, desc }) {
    const chave = 'voz:pos:' + livro + (previa ? ':a' : '');
    if (pronto && !pronto.paras.length && desc) pronto.paras = [{ t: desc, pg: 1 }];
    let fechado = ls.get('voz:fechado', false), dados = pronto || null, idx = ls.get(chave, 0), tocando = false, vel = ls.get('voz:vel', 1), seguir = ls.get('voz:seguir', true), ultPg = 0;
    const btn = bar.querySelector('#vozbtn'); btn.disabled = false;
    const ctl = document.createElement('div'); ctl.className = 'voz-ctl'; ctl.hidden = true;
    ctl.innerHTML = `<button class="vbt" data-v="prev" aria-label="Voltar parágrafo">${IC.prev}</button><button class="vbt grande" data-v="tg" aria-label="Tocar ou pausar">${IC.play}</button><button class="vbt" data-v="next" aria-label="Avançar parágrafo">${IC.next}</button><button class="vbt vel" data-v="vel" aria-label="Velocidade">${vel}x</button><button class="vbt vel ${seguir ? 'on' : ''}" data-v="seg" aria-label="Página acompanha a leitura">Seguir</button><select class="vsel" aria-label="Escolher a voz"></select><span class="voz-info small muted"></span><button class="vbt vfechar" data-v="x" aria-label="Fechar a barra de áudio">✕</button>`;
    bar.after(ctl);
    const sel = ctl.querySelector('.vsel');
    const encher = () => Promise.all([vozes(), escolherVoz()]).then(([vs, v]) => { const c = ptVozes(vs);
      const temN = nuvem === true;
      if (!c.length && !temN) { sel.hidden = true; return; }
      sel.hidden = false;
      sel.innerHTML = (temN ? '<option value="n">Voz da loja · natural</option>' : '') + c.map((x, i) => `<option value="${i}">${(tipo(x) ? (tipo(x) === 'masculina' ? 'Masculina' : 'Feminina') + ' · ' : '') + x.name.replace(/[<>&"]/g, '').slice(0, 40)}</option>`).join('');
      sel.value = usarNuvem() ? 'n' : String(Math.max(0, c.indexOf(v))); sel._c = c; });
    encher(); if (nuvem == null) setTimeout(encher, 2500);
    sel.addEventListener('change', () => { if (sel.value === 'n') ls.set('voz:usarNuvem', true); else { const v = sel._c && sel._c[+sel.value]; if (!v) return; ls.set('voz:usarNuvem', false); trocarVoz(v.name); } if (tocando) { parar(); tocar(); } });
    const info = ctl.querySelector('.voz-info'); const tg = ctl.querySelector('[data-v=tg]');
    const pintar = () => { tg.innerHTML = tocando ? IC.pause : IC.play; btn.classList.toggle('falando', tocando);
      if (dados) info.textContent = `Parágrafo ${Math.min(idx + 1, dados.paras.length)} de ${dados.paras.length} · pág. ${dados.paras[Math.min(idx, dados.paras.length - 1)]?.pg || '-'}`; };
    let preparar = async function () {
      if (dados) return dados; info.textContent = 'Preparando a leitura…'; if (!fechado) ctl.hidden = false;
      const pgs = await extrair(doc); dados = montar(pgs, previa); if (!dados.paras.length && desc) dados.paras = [{ t: desc, pg: 1 }]; if (idx >= dados.paras.length) idx = 0; return dados; };
    function irPagina(pg) { if (!seguir || pg === ultPg) return; ultPg = pg; const c = el.querySelectorAll('canvas.pagina')[pg - 1]; if (c) { const h = document.querySelector('header'); const alto = h && getComputedStyle(h).position !== 'static' ? h.offsetHeight : 0; scrollTo({ top: c.getBoundingClientRect().top + scrollY - alto - 8, behavior: 'smooth' }); } }
    function fimLivro() {
      tocando = false; idx = 0; ls.set(chave, 0); pintar();
      if (previa) { info.textContent = 'Fim do 1º capítulo.'; const fimEl = document.getElementById('fimAmostra'); if (fimEl) { fimEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); fimEl.classList.add('pisca'); }
        aviso('Gostou? Compre por ' + precoTxt + ' para ouvir o livro inteiro.'); }
      else info.textContent = 'Fim do livro.';
    }
    function tocar() {
      if (!dados.paras.length) { aviso('Não achei texto para ler neste PDF.'); return pausar(); }
      tocando = true; pintar(); const sessao = { aoParar: () => { tocando = false; pintar(); } }; atual = sessao;
      const p = dados.paras[idx]; irPagina(p.pg);
      const seguinte = () => { if (atual !== sessao) return; idx++; ls.set(chave, idx); if (idx >= dados.paras.length) { atual = null; return fimLivro(); } tocar(); };
      if (usarNuvem() && !previa) {
        const lista = blocos(p.t); const nx = dados.paras[idx + 1]; if (nx) urlDe(livro, blocos(nx.t)[0], 'livro').catch(() => { });
        return tocarNuvem(livro, 'livro', lista, vel, seguinte, i => ok ? falarTrechos(trechos(lista.slice(i).join(' ')), vel, seguinte) : pausar());
      }
      falarTrechos(trechos(p.t), vel, seguinte);
    }
    function pausar() { if (atual) parar(); tocando = false; pintar(); }
    async function alternar() {
      if (!ok && !usarNuvem()) return aviso('Seu aparelho não tem voz disponível neste navegador.');
      if (tocando) return pausar();
      parar(); fechado = false; ls.set('voz:fechado', false); ctl.hidden = false;
      if (usarNuvem()) destravar(); // libera o som do iPhone dentro do toque
      if (dados) return tocar(); // já preparado: fala na hora
      // ainda preparando: fala um aviso curto JÁ (libera a voz do celular) e começa o livro em seguida
      tocando = true; pintar(); if (!usarNuvem()) falarTrechos(['Abrindo o livro.'], vel);
      try { await preparar(); } catch (x) { aviso('Não consegui preparar a leitura.'); tocando = false; pintar(); return; }
      if (!tocando) return; tocar();
    }
    btn.addEventListener('click', alternar);
    ctl.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v === 'x') { pausar(); fechado = true; ls.set('voz:fechado', true); ctl.hidden = true; aviso('Para ouvir de novo, toque no alto-falante (Ouvir).'); return; } if (!b || !dados) return; const v = b.dataset.v;
      if (v === 'tg') return alternar();
      if (v === 'prev' || v === 'next') { idx = Math.max(0, Math.min(dados.paras.length - 1, idx + (v === 'next' ? 1 : -1))); ls.set(chave, idx); ultPg = 0; if (tocando) { parar(); tocar(); } else pintar(); return; }
      if (v === 'vel') { vel = VEL[(VEL.indexOf(vel) + 1) % VEL.length] || 1; ls.set('voz:vel', vel); b.textContent = String(vel).replace('.', ',') + 'x'; if (tocando) { parar(); tocar(); } return; }
      if (v === 'seg') { seguir = !seguir; ls.set('voz:seguir', seguir); b.classList.toggle('on', seguir); ultPg = 0; } });
    ctl.querySelector('[data-v=vel]').textContent = String(vel).replace('.', ',') + 'x';
    let prep = null; const preparar0 = preparar; preparar = () => (prep ||= preparar0().catch(x => { prep = null; throw x; }));
    setTimeout(() => { if (document.body.contains(btn)) preparar().then(() => { if (!tocando) { if (!fechado) ctl.hidden = false; pintar(); } }).catch(() => { }); }, 800);
    if (dados) { if (!fechado) ctl.hidden = false; pintar(); if (idx > 0) info.textContent = `Continua do parágrafo ${idx + 1} · toque no megafone`; }
  }

  window.Voz = { ok, MEGA, falar, parar, extrair, montar, player };
})();
