// Painel do dono: gráfico de visitas (só o dono lê; o banco confere com is_admin).
(function () {
  'use strict';
  const TZ = 'America/Sao_Paulo';
  const diaSP = d => d.toLocaleDateString('en-CA', { timeZone: TZ });
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  const ddmm = s => s.slice(8, 10) + '/' + s.slice(5, 7);
  const CSS = `.vis{margin:12px 0 14px}.vis h2{font-size:1.05rem;margin:0 0 8px}.vis-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.vis-kpis div{background:var(--surface2);border-radius:12px;padding:10px}.vis-kpis small{display:block;font-size:.7rem;color:var(--muted);line-height:1.2}.vis-kpis b{font-size:1.25rem}
.vis svg{width:100%;height:auto;display:block;touch-action:manipulation}.vis .bar{fill:#2563eb}[data-theme=dark] .vis .bar{fill:#3b82f6}.vis .hit{fill:transparent;cursor:pointer}
.vis .hit:hover+.bar,.vis .sel{opacity:.75}.vis .eixo{stroke:var(--line);stroke-width:1}.vis text{fill:var(--muted);font-size:11px}.vis-dica{min-height:1.3em;font-size:.86rem;margin:6px 0 2px;color:var(--ink)}
.vis details{margin-top:8px}.vis summary{cursor:pointer;color:var(--muted);font-size:.86rem}.vis table{width:100%;border-collapse:collapse;font-size:.86rem;margin-top:6px}.vis td,.vis th{padding:4px 6px;border-bottom:1px solid var(--line);text-align:right}.vis td:first-child,.vis th:first-child{text-align:left}`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  async function caixa() {
    const { data, error } = await window.__sb.rpc('visitas_painel', { dias: 30 });
    if (error) return `<div class="card vis"><h2>Visitas ao site</h2><p class="small muted">Não consegui carregar as visitas agora.</p></div>`;
    try { localStorage.setItem('ed-nao-contar', '1'); } catch { } // aparelho do dono não entra na conta
    const mapa = {}; (data || []).forEach(r => { mapa[r.dia] = r; });
    const dias = []; const agora = Date.now();
    for (let i = 29; i >= 0; i--) { const s = diaSP(new Date(agora - i * 864e5)); if (!dias.find(d => d.dia === s)) dias.push({ dia: s, pessoas: (mapa[s] || {}).pessoas || 0, paginas: (mapa[s] || {}).paginas || 0 }); }
    const soma = (n, k) => dias.slice(-n).reduce((a, d) => a + d[k], 0);
    const W = 600, H = 190, L = 34, B = 22, T = 10, larg = (W - L) / dias.length, alt = H - B - T;
    const max = Math.max(1, ...dias.map(d => d.pessoas)); const topo = max <= 4 ? max : max <= 10 ? 10 : Math.ceil(max / 10) * 10;
    const y = v => T + alt - (v / topo) * alt;
    const barras = dias.map((d, i) => {
      const x = L + i * larg + 1, w = Math.max(2, larg - 2), h = (d.pessoas / topo) * alt, yy = T + alt - h, r = Math.min(4, w / 2, h);
      const forma = h > 0 ? `<path class="bar" d="M${x},${T + alt}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + w - r}Q${x + w},${yy} ${x + w},${yy + r}V${T + alt}Z"/>` : '<g></g>';
      const tip = `${ddmm(d.dia)}: ${fmt(d.pessoas)} ${d.pessoas === 1 ? 'pessoa' : 'pessoas'}, ${fmt(d.paginas)} ${d.paginas === 1 ? 'página aberta' : 'páginas abertas'}`;
      return `<rect class="hit" x="${L + i * larg}" y="${T}" width="${larg}" height="${alt + B}" data-vis="${tip}"><title>${tip}</title></rect>${forma}`;
    }).join('');
    const rot = dias.map((d, i) => (i % 7 === 1 || i === dias.length - 1) ? `<text x="${i === dias.length - 1 ? W : L + i * larg + larg / 2}" y="${H - 6}" text-anchor="${i === dias.length - 1 ? 'end' : 'middle'}">${i === dias.length - 1 ? 'hoje' : ddmm(d.dia)}</text>` : '').join('');
    const grade = [0, Math.round(topo / 2), topo].filter((v, i, a) => a.indexOf(v) === i).map(v => `<line class="eixo" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" ${v ? 'stroke-dasharray="3 4"' : ''}/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('');
    const ult = dias[dias.length - 1];
    return `<div class="card vis" id="visbox"><h2>Visitas ao site</h2>
      <div class="vis-kpis"><div><small>Hoje</small><b>${fmt(ult.pessoas)}</b></div><div><small>Últimos 7 dias</small><b>${fmt(soma(7, 'pessoas'))}</b></div><div><small>Últimos 30 dias</small><b>${fmt(soma(30, 'pessoas'))}</b></div></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pessoas por dia nos últimos 30 dias">${grade}${barras}${rot}</svg>
      <p class="vis-dica" id="visdica">Toque numa barra para ver o dia.</p>
      <p class="small muted" style="margin:2px 0">Pessoas por dia. Cada aparelho conta 1 vez por dia; o seu não entra na conta. Páginas abertas em 30 dias: ${fmt(soma(30, 'paginas'))}.</p>
      <details><summary>Ver em tabela</summary><table><tr><th>Dia</th><th>Pessoas</th><th>Páginas</th></tr>${dias.slice().reverse().map(d => `<tr><td>${ddmm(d.dia)}</td><td>${fmt(d.pessoas)}</td><td>${fmt(d.paginas)}</td></tr>`).join('')}</table></details></div>`;
  }

  const antes = R.admin;
  R.admin = async (p, sub, id) => {
    const html = await antes(p, sub, id);
    if (sub || !html || html.indexOf('adm-kpis') < 0) return html;
    let box = ''; try { box = await caixa(); } catch { }
    return html.replace('<div class="adm-acoes">', box + '<div class="adm-acoes">');
  };
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-vis]'); if (!t) return;
    document.querySelectorAll('.vis .sel').forEach(e => e.classList.remove('sel'));
    const b = t.nextElementSibling; if (b) b.classList.add('sel');
    const d = document.getElementById('visdica'); if (d) d.textContent = t.dataset.vis;
  });
})();
