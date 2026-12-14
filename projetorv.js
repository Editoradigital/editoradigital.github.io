// Projeto padrão Prefeitura de Rio Verde (só o dono): questionário, foto/câmera do rascunho,
// conferência dos índices e folha A1 de pré-projeto (implantação, situação, quadros e carimbo) em PDF e DXF.
// O desenho completo (planta, cortes, fachada) é feito pelo Claude a partir do pedido salvo.
(function () {
  'use strict';
  const sb = () => window.__sb;
  const dono = () => typeof isDono === 'function' && isDono();
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : NaN; };
  const br = (v, n = 2) => isFinite(v) ? v.toFixed(n).replace('.', ',') : '-';
  const aviso = t => { if (typeof toast === 'function') toast(t); else alert(t); };

  // ---------- regras de Rio Verde (LC 5.478/2008, Tabela I, zonas residenciais) ----------
  // Conferir na SUDERV a zona do lote (Certidão de Uso do Solo). Valores editáveis no formulário.
  const RV = { to: 70, ca: 1, perm: 20, recF: 3.0, recL: 1.5, recFundo: 1.5, recarga: 200, beiral: 1.2 };
  const ZONAS = { 'ZR-I': 'ZR-I', 'ZR-II': 'ZR-II', 'ZR-III': 'ZR-III', outra: 'Outra (conferir)', ns: 'Não sei' };
  const ST = { rascunho: ['Rascunho', ''], enviado: ['Enviado para o Claude', 'info'], gerando: ['Claude desenhando', 'info'], pronto: ['Projeto pronto', 'ok'], ajuste: ['Precisa de ajuste', 'aviso'] };
  const AMB = [ // id, nome, padrão, m² por unidade (estimativa)
    ['sala', 'Sala de estar', 1, 12], ['jantar', 'Sala de jantar', 0, 9], ['cozinha', 'Cozinha', 1, 9], ['quartos', 'Quartos', 2, 9],
    ['suites', 'Suítes (com banheiro)', 0, 14], ['banheiros', 'Banheiro social', 1, 3.2], ['lavabo', 'Lavabo', 0, 2], ['servico', 'Área de serviço', 1, 4],
    ['gourmet', 'Área gourmet / varanda', 0, 12], ['escritorio', 'Escritório', 0, 7], ['despensa', 'Despensa', 0, 3]];
  const TELHA = { fibro: ['Telha fibrocimento com platibanda', 15], metal: ['Telha metálica / sanduíche', 6], ceram: ['Telha cerâmica aparente', 30], laje: ['Laje impermeabilizada', 2] };
  const RUMO = { N: 0, NE: 45, L: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315 };
  const RUMO_TXT = { N: 'Norte', NE: 'Nordeste', L: 'Leste', SE: 'Sudeste', S: 'Sul', SO: 'Sudoeste', O: 'Oeste', NO: 'Noroeste' };

  // ---------- cálculos ----------
  function lote(d) {
    const W = num(d.testada), F = num(d.fundo), Le = num(d.lado_esq), Ld = num(d.lado_dir);
    if (!(W > 0 && F > 0 && Le > 0 && Ld > 0)) return null;
    const A = [0, 0], B = [W, 0], D = [0, Le];
    // C: |C-B| = Ld e |C-D| = F (lado esquerdo a 90° da frente)
    const dx = B[0] - D[0], dy = B[1] - D[1], dist = Math.hypot(dx, dy);
    let C = null, torto = false;
    if (dist <= F + Ld && dist >= Math.abs(F - Ld)) {
      const a = (F * F - Ld * Ld + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, F * F - a * a));
      const mx = D[0] + a * dx / dist, my = D[1] + a * dy / dist;
      const c1 = [mx + h * dy / dist, my - h * dx / dist], c2 = [mx - h * dy / dist, my + h * dx / dist];
      C = (c1[1] > c2[1]) ? c1 : c2;
    }
    if (!C || C[1] <= 0) { C = [W, Ld]; torto = true; }
    const P = [A, B, C, D];
    let ar = 0; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; }
    return { P, area: Math.abs(ar) / 2, W, F, Le, Ld, torto };
  }
  function recuos(d) {
    const f = num(d.rec_frente), e = num(d.rec_esq), r = num(d.rec_dir), b = num(d.rec_fundo);
    return { f: isFinite(f) ? f : RV.recF, e: isFinite(e) ? e : RV.recL, r: isFinite(r) ? r : RV.recL, b: isFinite(b) ? b : RV.recFundo };
  }
  function inset(P, ds) { // polígono anti-horário, ds = distância de cada lado (A-B, B-C, C-D, D-A)
    const L = P.map((p, i) => { const q = P[(i + 1) % P.length]; const ex = q[0] - p[0], ey = q[1] - p[1], n = Math.hypot(ex, ey); const nx = -ey / n, ny = ex / n; return [p[0] + nx * ds[i], p[1] + ny * ds[i], ex, ey]; });
    return L.map((l, i) => { const m = L[(i + L.length - 1) % L.length]; const den = m[2] * l[3] - m[3] * l[2]; if (Math.abs(den) < 1e-9) return [l[0], l[1]]; const t = ((l[0] - m[0]) * l[3] - (l[1] - m[1]) * l[2]) / den; return [m[0] + m[2] * t, m[1] + m[3] * t]; });
  }
  function areaEstimada(d) {
    const fat = { baixo: 0.9, medio: 1, alto: 1.3 }[d.padrao] || 1;
    let s = 0; const lista = [];
    for (const [id, nome, , m2] of AMB) { const q = parseInt(d['a_' + id] || 0, 10) || 0; if (q > 0) { s += q * m2 * fat; lista.push([nome, q]); } }
    const vagas = parseInt(d.vagas || 0, 10) || 0;
    if (d.garagem === 'coberta' && vagas) { s += vagas * 15; lista.push(['Garagem coberta (vagas)', vagas]); }
    else if (d.garagem === 'descoberta' && vagas) lista.push(['Garagem descoberta (vagas)', vagas]);
    if (d.outros) lista.push([String(d.outros).slice(0, 60), '']);
    if (!s) s = ({ baixo: 55, medio: 70, alto: 110 }[d.padrao] || 70) / 1.22;
    return { area: Math.round(s * 1.22), lista };
  }
  function calc(d) {
    const L = lote(d), est = areaEstimada(d); let rc = recuos(d);
    const areaCasa = num(d.area_casa) > 0 ? num(d.area_casa) : est.area;
    const pav = d.tipo === 'sobrado' ? 2 : 1;
    const proj = d.tipo === 'sobrado' ? Math.round(areaCasa * 0.55) : areaCasa;
    const idx = { to: num(d.i_to) || RV.to, ca: num(d.i_ca) || RV.ca, perm: num(d.i_perm) || RV.perm };
    const o = { L, rc, est, areaCasa, proj, pav, idx, alertas: [] };
    if (!L) return o;
    // lote estreito (5 x 25 até 6 x 30): modelo do projeto aprovado em Rio Verde.
    // Casa no fundo, encostada no fundo e numa lateral (parede sem janela = muro);
    // 1,50 m só do lado das janelas; garagem descoberta no recuo da frente.
    const prof = Math.min(L.Le, L.Ld), temRec = ['rec_frente', 'rec_esq', 'rec_dir', 'rec_fundo'].some(k => isFinite(num(d[k])));
    o.estreito = L.W >= 4.99 && L.W < 7 && prof >= 20;
    if (o.estreito && !temRec) {
      o.ladoJanela = d.lado_janela === 'dir' ? 'dir' : 'esq';
      rc = { f: RV.recF, e: o.ladoJanela === 'esq' ? RV.recL : 0, r: o.ladoJanela === 'dir' ? RV.recL : 0, b: 0 }; o.rc = rc;
    }
    o.edif = inset(L.P, [rc.f, rc.r, rc.b, rc.e]);
    const e = o.edif; o.larg = Math.min(e[1][0], e[2][0]) - Math.max(e[0][0], e[3][0]); o.prof = Math.min(e[2][1], e[3][1]) - Math.max(e[0][1], e[1][1]);
    o.areaEdif = Math.max(0, o.larg) * Math.max(0, o.prof);
    o.to = proj / L.area * 100; o.ca = areaCasa / L.area;
    o.permMin = L.area * idx.perm / 100; o.permDisp = L.area - proj - (d.garagem === 'descoberta' ? (parseInt(d.vagas || 0, 10) || 0) * 12.5 : 0) - 1.2 * (L.W); // menos calçadas internas
    o.recarga = proj / RV.recarga;
    const al = o.alertas;
    if (L.torto) al.push('As medidas dos lados não fecham. Desenhei o lote como retângulo: confira frente, fundo e lados.');
    if (rc.f < RV.recF) al.push(`Recuo de frente ${br(rc.f)} m: o mínimo em zona residencial é ${br(RV.recF)} m.`);
    for (const [k, nome] of [['e', 'esquerdo'], ['r', 'direito'], ['b', 'fundo']]) if (rc[k] > 0 && rc[k] < RV.recL) al.push(`Recuo ${nome} de ${br(rc[k])} m: com janela precisa de ${br(RV.recL)} m. Na divisa (0) só parede sem abertura.`);
    if (o.to > idx.to) al.push(`Ocupação de ${br(o.to, 1)}% passa do máximo de ${br(idx.to, 0)}%.`);
    if (o.ca > idx.ca) al.push(`Aproveitamento ${br(o.ca)} passa de ${br(idx.ca, 1)} (precisa de outorga onerosa).`);
    if (proj > o.areaEdif + 0.5) al.push(`A casa (${br(proj, 0)} m² de projeção) não cabe dentro dos recuos (${br(o.areaEdif, 0)} m²). Pense em sobrado ou recuos menores.`);
    if (o.permDisp < o.permMin) al.push(`Sobra pouca área permeável (precisa de ${br(o.permMin, 1)} m²). A caixa de recarga pode complementar (art. 124 da Lei 5.318/2007).`);
    if (L.W < 4.99) al.push(`Frente de ${br(L.W)} m: o lote mínimo é 5 x 25 m.`);
    if (o.estreito && prof < 25) al.push(`Lote de ${br(L.W)} x ${br(prof)} m: o lote mínimo é 5 x 25 m.`);
    if (o.estreito && o.larg > 0) { const pc = Math.min(o.prof, proj / o.larg), frente = prof - pc; if (frente < 4.99) al.push(`Sobram ${br(frente)} m na frente: o carro precisa de 5,00 m. Diminua a casa ou pense em sobrado.`); }
    if (L.area < 200 && !o.estreito) al.push('Lote pequeno: confira o lote mínimo do loteamento.');
    return o;
  }

  // ---------- desenho (primitivas em mm de papel; y para cima) ----------
  function Desenho() { this.e = []; }
  Desenho.prototype = {
    L(x1, y1, x2, y2, o = {}) { this.e.push({ t: 'L', a: [x1, y1, x2, y2], w: o.w || 0.25, ly: o.ly || '0', dash: o.dash, cor: o.cor }); },
    P(p, o = {}) { this.e.push({ t: 'P', p, c: o.c !== false, w: o.w || 0.25, ly: o.ly || '0', dash: o.dash, fill: o.fill, cor: o.cor, sol: o.sol }); },
    C(x, y, r, o = {}) { this.e.push({ t: 'C', x, y, r, w: o.w || 0.25, ly: o.ly || '0', fill: o.fill, cor: o.cor }); },
    T(x, y, s, h = 2.5, o = {}) { if (s === '' || s == null) return; this.e.push({ t: 'T', x, y, s: String(s), h, al: o.al || 'l', b: o.b, r: o.r || 0, ly: o.ly || 'TEXTO', cor: o.cor }); },
    R(x, y, w, h, o) { this.P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); },
    I(x, y, w, h, o = {}) { this.e.push({ t: 'I', x, y, w, h, ly: o.ly || 'CARIMBO', alt: o.alt || '' }); },
    hach(p, ang, passo, o = {}) { // linhas de hachura recortadas no polígono
      const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
      const proj = p.map(q => q[0] * nx + q[1] * ny), mn = Math.min(...proj), mx = Math.max(...proj);
      for (let k = mn + passo / 2; k < mx; k += passo) {
        const xs = [];
        for (let i = 0; i < p.length; i++) {
          const a = p[i], b = p[(i + 1) % p.length], pa = a[0] * nx + a[1] * ny - k, pb = b[0] * nx + b[1] * ny - k;
          if ((pa < 0) !== (pb < 0)) { const t = pa / (pa - pb); xs.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        }
        xs.sort((u, v) => (u[0] * ca + u[1] * sa) - (v[0] * ca + v[1] * sa));
        for (let i = 0; i + 1 < xs.length; i += 2) this.L(xs[i][0], xs[i][1], xs[i + 1][0], xs[i + 1][1], { w: o.w || 0.13, ly: o.ly || 'HACH', cor: o.cor });
      }
    },
    cota(x1, y1, x2, y2, off, txt, o = {}) {
      const dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy); if (n < 1) return;
      const nx = -dy / n * off, ny = dx / n * off, a = [x1 + nx, y1 + ny], b = [x2 + nx, y2 + ny];
      this.L(x1, y1, a[0] + nx * 0.15, a[1] + ny * 0.15, { w: 0.13, ly: 'COTA' }); this.L(x2, y2, b[0] + nx * 0.15, b[1] + ny * 0.15, { w: 0.13, ly: 'COTA' });
      this.L(a[0], a[1], b[0], b[1], { w: 0.18, ly: 'COTA' });
      for (const p of [a, b]) this.L(p[0] - 1.1, p[1] - 1.1, p[0] + 1.1, p[1] + 1.1, { w: 0.35, ly: 'COTA' });
      let ang = Math.atan2(dy, dx) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang <= -90) ang += 180;
      const s = Math.sign(off) || 1, ux = -Math.sin(ang * Math.PI / 180) * 1.2 * s, uy = Math.cos(ang * Math.PI / 180) * 1.2 * s;
      this.T((a[0] + b[0]) / 2 + (s > 0 ? ux : 0), (a[1] + b[1]) / 2 + (s > 0 ? uy : 0), txt, o.h || 2.2, { al: 'c', r: ang, ly: 'COTA' });
    },
    tabela(x, yt, cols, rows, o = {}) { // cols = [larguras], rows = [[...]]; primeira linha cabeçalho
      const rh = o.rh || 5, W = cols.reduce((a, b) => a + b, 0);
      if (o.titulo) { this.R(x, yt - 6, W, 6, { w: 0.35, ly: 'CARIMBO', fill: '#e8e8e8' }); this.T(x + W / 2, yt - 4.3, o.titulo, 2.8, { al: 'c', b: 1 }); yt -= 6; }
      rows.forEach((r, i) => {
        const y = yt - (i + 1) * rh; this.R(x, y, W, rh, { w: 0.18, ly: 'CARIMBO', fill: i === 0 && o.cab !== false ? '#f2f2f2' : null });
        let cx = x; r.forEach((c, j) => { if (j) this.L(cx, y, cx, y + rh, { w: 0.13, ly: 'CARIMBO' }); const al = j === 0 ? 'l' : 'c'; this.T(al === 'l' ? cx + 1.2 : cx + cols[j] / 2, y + rh / 2 - 1.0, c, o.h || 2.2, { al, b: i === 0 && o.cab !== false }); cx += cols[j]; });
      });
      return yt - rows.length * rh;
    }
  };

  function folha(d, o) {
    // o.so: só a implantação, desenhada em o.D dentro de o.area (folha única do projeto completo)
    const D = o.D || new Desenho(), W = 841, H = 594;
    if (!o.so) {
      D.R(0, 0, W, H, { w: 0.1, ly: 'MOLDURA', cor: '#bbbbbb' });
      D.R(25, 10, W - 35, H - 20, { w: 0.7, ly: 'MOLDURA' });
      D.L(646, 10, 646, H - 10, { w: 0.5, ly: 'MOLDURA' });
    }
    const cx0 = 646, cx1 = 831; // coluna do carimbo
    const L = o.L; let esc = 100;
    // ---------------- implantação
    const area = o.area || { x: 35, y: 175, w: 600, h: 400 };
    if (L) {
      const calc = num(d.calcada) > 0 ? num(d.calcada) : 2.5;
      const bx = Math.max(...L.P.map(p => p[0])), by = Math.max(...L.P.map(p => p[1]));
      const lw = bx + 9, lh = by + calc + 9; // margem para textos e cotas (m)
      esc = (o.escalas || [50, 75, 100, 125, 150, 200, 250, 300, 400, 500]).find(s => lw * 1000 / s <= area.w && lh * 1000 / s <= area.h) || 500;
      const k = 1000 / esc, ox = area.x + (area.w - bx * k) / 2, oy = area.y + (calc + 4.5) * k + (area.h - lh * k) / 2;
      const T = p => [ox + p[0] * k, oy + p[1] * k];
      o.T = T; o.k = k;
      const P = L.P.map(T);
      // calçada padrão de Rio Verde (modelo do projeto aprovado): só na largura do lote,
      // acesso do carro só na linha do meio-fio, Ipê-mirim em canteiro junto ao meio-fio, faixa livre
      const c0 = T([0, -calc]), c1 = T([L.W, 0]);
      D.R(c0[0], c0[1], c1[0] - c0[0], c1[1] - c0[1], { w: 0.25, ly: 'CALCADA', fill: '#dcdcdc' });
      D.L(c0[0], c0[1], c1[0], c0[1], { w: 0.5, ly: 'CALCADA' }); D.L(c0[0], c0[1] - 0.15 * k, c1[0], c0[1] - 0.15 * k, { w: 0.18, ly: 'CALCADA' });
      for (const xx of [0, L.W]) { const q = T([xx, -calc - 0.15]), q2 = T([xx, 0]); D.L(q[0], q[1], q2[0], q2[1], { w: 0.35, ly: 'LOTE' }); }
      D.T((c0[0] + c1[0]) / 2, c0[1] - 0.15 * k - 6, String(d.rua || 'RUA').toUpperCase(), 3.5, { al: 'c', b: 1 });
      const ladoGar = o.estreito && o.ladoJanela ? (o.ladoJanela === 'esq' ? 'dir' : 'esq') : (d.lado_garagem === 'dir' ? 'dir' : 'esq');
      const temGar = d.garagem !== 'nao', can = L.W < 6 ? 0.70 : 0.80, faixaS = Math.max(0.5, can + 0.05);
      // acesso p/ carro: rampa só na linha do meio-fio (0,50 m), com seta
      let ax0 = 0, ax1 = 0;
      if (temGar) {
        const aw = Math.max(2.4, Math.min(3.0, L.W - can - 0.9)); ax0 = ladoGar === 'dir' ? L.W - 0.30 - aw : 0.30; ax1 = ax0 + aw;
        const tr = [[ax0 - 0.2, -calc], [ax1 + 0.2, -calc], [ax1, -calc + 0.5], [ax0, -calc + 0.5]].map(T);
        D.P(tr, { w: 0.25, ly: 'CALCADA', fill: '#ffffff' }); D.hach(tr, Math.PI / 4, 1.2, { ly: 'CALCADA', cor: '#777777' });
        const am = (ax0 + ax1) / 2, s0 = T([am, -calc - 0.10]), s1 = T([am, -calc + 1.75]);
        D.L(s0[0], s0[1], s1[0], s1[1], { w: 0.5, ly: 'CALCADA' }); D.P([[s1[0], s1[1] + 2.6], [s1[0] - 1.3, s1[1]], [s1[0] + 1.3, s1[1]]], { w: 0.2, ly: 'CALCADA', fill: '#111111' });
        const tt = T([am, -calc + 1.15]); D.R(tt[0] - 10.5, tt[1] - 1.6, 21, 3.8, { w: 0.01, ly: 'CALCADA', fill: '#dcdcdc', cor: '#dcdcdc' }); D.T(tt[0], tt[1] - 0.6, 'ACESSO P/ CARRO', 1.8, { al: 'c', b: 1, ly: 'CALCADA' });
      }
      // Ipê-mirim (pequeno porte) em canteiro junto ao meio-fio, do lado oposto ao acesso
      if (d.arvore !== 'nao') {
        const kx = ladoGar === 'dir' ? 0.30 : L.W - 0.30 - can, q0 = T([kx, -calc + 0.05]), q1 = T([kx + can, -calc + 0.05 + can]);
        D.R(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1], { w: 0.3, ly: 'ARVORE', fill: '#c8e6c0', cor: '#2e7d32' });
        const ac = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2]; arvore(D, ac[0], ac[1], 0.5 * can * k);
        const lx = ladoGar === 'dir' ? c0[0] - 14 : c1[0] + 14, ly = c0[1] + 1.4 * k;
        D.L(ac[0], ac[1], lx + (ladoGar === 'dir' ? 1 : -1), ly, { w: 0.18, ly: 'TEXTO' });
        D.T(lx, ly - 0.8, 'IPÊ MIRIM', 2.4, { al: ladoGar === 'dir' ? 'r' : 'l', b: 1 });
        D.T(lx, ly - 4.0, 'canteiro ' + br(can) + ' x ' + br(can), 1.8, { al: ladoGar === 'dir' ? 'r' : 'l' });
      }
      // faixa livre (cadeirante) e rótulo da calçada, fora do lote para não cobrir o desenho
      const fl = calc - faixaS, sx = ladoGar === 'dir' ? c1[0] + 4 : c0[0] - 4, al2 = ladoGar === 'dir' ? 'l' : 'r';
      D.T(sx, c0[1] + 0.62 * calc * k, `CALÇADA ${br(calc)} m`, 2.4, { al: al2, b: 1, ly: 'CALCADA' });
      D.T(sx, c0[1] + 0.62 * calc * k - 3.4, `faixa livre ${br(fl)} m`, 1.9, { al: al2, ly: 'CALCADA' });
      D.T(sx, c0[1] + 0.62 * calc * k - 6.4, 'i = 2% a 5%', 1.9, { al: al2, ly: 'CALCADA' });
      o.calcada = { largura: calc, acesso: temGar ? [ax0, ax1] : null, canteiro: can, faixaLivre: fl };
      // lote
      D.P(P, { w: 0.7, ly: 'LOTE' });
      // recuos
      const E = o.edif.map(T);
      if (!(o.estreito && o.ladoJanela)) D.P(E, { w: 0.25, ly: 'RECUO', dash: [3, 1.5], cor: '#c0392b' });
      // mancha da edificação
      if (o.proj > 0 && o.larg > 0) {
        const est = o.estreito && o.ladoJanela, cr = d._casa;
        let largM = est ? o.larg : Math.min(o.larg, Math.max(5, Math.sqrt(o.proj * 0.85))), profM = Math.min(o.prof, o.proj / largM);
        let x0 = est ? Math.max(o.edif[0][0], o.edif[3][0]) : ladoGar === 'dir' ? Math.max(o.edif[0][0], o.edif[3][0]) : Math.min(o.edif[1][0], o.edif[2][0]) - largM;
        let y0 = est ? Math.min(o.edif[2][1], o.edif[3][1]) - profM : Math.max(o.edif[0][1], o.edif[1][1]);
        if (cr) { largM = cr.largura; profM = cr.comprimento; x0 = cr.x0; y0 = cr.y0; }
        if (est) { modeloEstreito(D, T, k, L, o, x0, y0, largM, profM, d); o.casaY0 = y0; o.casaX = [x0, x0 + largM]; }
        else if (cr) { o.casaY0 = y0; o.casaX = [x0, x0 + largM]; }
        const m = [[x0, y0], [x0 + largM, y0], [x0 + largM, y0 + profM], [x0, y0 + profM]].map(T); o.fundoCasa = y0 + profM;
        if (!o.semMancha) {
        D.P(m, { w: 0.5, ly: 'EDIF', fill: '#ececec' }); D.hach(m, Math.PI / 4, 2.2, { ly: 'HACH', cor: '#9a9a9a' });
        const mc = [(m[0][0] + m[2][0]) / 2, (m[0][1] + m[2][1]) / 2];
        if (Math.abs(m[1][0] - m[0][0]) >= 64) {
          D.R(mc[0] - 30, mc[1] - 6, 60, 12, { w: 0.13, ly: 'TEXTO', fill: '#ffffff' });
          D.T(mc[0], mc[1] + 1.2, cr ? 'EDIFICAÇÃO' : 'PROJEÇÃO DA EDIFICAÇÃO', 2.5, { al: 'c', b: 1 }); D.T(mc[0], mc[1] - 3, cr ? `A = ${br(cr.area)} m²` : `cerca de ${br(o.proj, 1)} m² (a definir)`, 2.2, { al: 'c' });
        } else { // casa estreita: rótulo em pé
          D.R(mc[0] - 6, mc[1] - 30, 12, 60, { w: 0.13, ly: 'TEXTO', fill: '#ffffff' });
          D.T(mc[0] - 1.2, mc[1], cr ? 'EDIFICAÇÃO' : 'PROJEÇÃO DA EDIFICAÇÃO', 2.5, { al: 'c', b: 1, r: 90 }); D.T(mc[0] + 3, mc[1], cr ? `A = ${br(cr.area)} m²` : `cerca de ${br(o.proj, 1)} m² (a definir)`, 2.2, { al: 'c', r: 90 });
        }
        }
      }
      // área permeável indicativa no fundo (atrás da casa)
      const fy = (o.fundoCasa || Math.min(o.edif[2][1], o.edif[3][1])) + 1.0;
      if (Math.min(L.Le, L.Ld) - fy > 1.5) {
        const pp = inset(L.P, [fy, 0.3, 0.3, 0.3]).map(T); D.P(pp, { w: 0.13, ly: 'PERM', dash: [1, 1], cor: '#2e8b57' });
        const dentro = (x, y) => { let c = false; for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) { const a = pp[i], b = pp[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
        const xs = pp.map(q => q[0]), ys = pp.map(q => q[1]);
        for (let gx = Math.min(...xs) + 4; gx < Math.max(...xs) - 2; gx += 7) for (let gy = Math.min(...ys) + 4; gy < Math.max(...ys) - 2; gy += 7) if (dentro(gx, gy) && dentro(gx + 1, gy + 1) && dentro(gx - 1, gy - 1)) { D.L(gx - 0.9, gy, gx + 0.9, gy, { w: 0.13, ly: 'PERM', cor: '#2e8b57' }); D.L(gx, gy - 0.9, gx, gy + 0.9, { w: 0.13, ly: 'PERM', cor: '#2e8b57' }); }
        const pc = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; D.R(pc[0] - 17, pc[1] - 3, 34, 6, { w: 0.01, fill: '#ffffff', cor: '#ffffff' }); D.T(pc[0], pc[1] - 1, 'ÁREA PERMEÁVEL', 2.2, { al: 'c', cor: '#2e8b57' });
      }
      // confrontantes (vistos da rua, de frente para o lote)
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const ml = mid(P[3], P[0]), mr = mid(P[1], P[2]), mb = mid(P[2], P[3]);
      const cof = o.confOff || 18;
      D.T(ml[0] - cof, ml[1], `LADO ESQUERDO: ${String(d.conf_esq || '-').toUpperCase()}`, 2.6, { al: 'c', r: 90, b: 1 });
      D.T(mr[0] + cof + 1, mr[1], `LADO DIREITO: ${String(d.conf_dir || '-').toUpperCase()}`, 2.6, { al: 'c', r: -90, b: 1 });
      D.T(mb[0], mb[1] + 11, `FUNDO: ${String(d.conf_fundo || '-').toUpperCase()}`, 2.6, { al: 'c', b: 1 });
      // cotas do lote e recuos
      D.cota(P[0][0], P[0][1], P[1][0], P[1][1], -(calc * k + 12), `${br(L.W)}`);
      D.cota(P[2][0], P[2][1], P[3][0], P[3][1], -6, `${br(L.F)}`);
      D.cota(P[3][0], P[3][1], P[0][0], P[0][1], -6, `${br(L.Le)}`);
      D.cota(P[1][0], P[1][1], P[2][0], P[2][1], -6, `${br(L.Ld)}`);
      const rc = o.rc, xm = (E[0][0] + E[1][0]) / 2;
      if (o.casaY0 != null) { // modelo estreito: cota da frente até a casa (garagem no recuo)
        const xc = T([d._casa && !o.estreito && d.lado_garagem === 'esq' ? o.casaX[1] - 0.4 : o.casaX[0] + 0.4, 0])[0], yc = T([0, o.casaY0])[1];
        D.cota(xc, P[0][1], xc, yc, 0.01, `${br(o.casaY0)}`, { h: 2 });
      } else {
        D.cota(xm, P[0][1], xm, E[0][1], 0.01, `${br(rc.f)}`, { h: 2 });
        D.T(E[0][0] + 1.5, E[0][1] + 2, 'LIMITE DOS RECUOS', 1.8, { cor: '#c0392b' });
      }
      // norte
      norte(D, area.x + area.w - 18, area.y + area.h - 22, RUMO[d.rumo] ?? 180);
      if (!o.so) { D.C(area.x + 14, area.y + area.h - 8, 6, { w: 0.35 }); D.T(area.x + 14, area.y + area.h - 9.2, '1', 3.5, { al: 'c', b: 1 }); }
      if (!o.so) { D.T(area.x + 23, area.y + area.h - 7.5, 'PLANTA DE IMPLANTAÇÃO / LOCAÇÃO', 3.8, { b: 1 }); D.T(area.x + 23, area.y + area.h - 12, `ESCALA 1:${esc}`, 2.6); }
    } else {
      D.T(area.x + area.w / 2, area.y + area.h / 2, 'Preencha as medidas do lote para desenhar a implantação.', 5, { al: 'c' });
    }
    if (o.so) return { D, esc };
    // ---------------- quadros embaixo
    const rows = d._amb ? [['Ambiente', 'Área']].concat(d._amb) : [['Ambiente', 'Qtde']].concat(o.est.lista.length ? o.est.lista.map(([n, q]) => [n, String(q)]) : [['Conforme rascunho e observações', '']]);
    D.tabela(35, 165, [70, 16], rows.slice(0, 14), { titulo: 'PROGRAMA DE NECESSIDADES', rh: 4.6 });
    const tl = TELHA[d.telhado] || TELHA.fibro, incl = num(d.inclinacao) || tl[1];
    D.tabela(130, 165, [62, 42], [['Item', 'Definição'], ['Tipo', d.tipo === 'sobrado' ? 'Sobrado (2 pav.)' : 'Térrea'], ['Padrão', { baixo: 'Baixo', medio: 'Médio', alto: 'Alto' }[d.padrao] || 'Médio'], ['Cobertura', tl[0].replace('Telha ', '')], ['Inclinação', `${br(incl, 0)}%`], ['Pé-direito', `${br(num(d.pe_direito) || 2.8)} m`], ['Garagem', d.garagem === 'coberta' ? `Coberta, ${d.vagas || 1} vaga(s)` : d.garagem === 'descoberta' ? `Descoberta, ${d.vagas || 1} vaga(s)` : 'Não'], ['Lado da garagem', d.lado_garagem === 'dir' ? 'Direito' : 'Esquerdo'], ['Área de serviço', d.servico_tipo === 'descoberta' ? 'Descoberta' : 'Coberta']], { titulo: 'DEFINIÇÕES DO PROJETO', rh: 4.6 });
    const notas = ['Não é permitido ter rampas na calçada, apenas na linha do meio-fio.', 'Declividade longitudinal acompanhando a topografia da rua.', 'Declividade transversal: mínimo 2% e máximo 5%.', 'Pavimentação antiderrapante, sem degraus.', 'Calçada só na largura do lote, sem desnível com os vizinhos.', 'Faixa livre de no mínimo 1,20 m para cadeirante (NBR 9050).', 'Plantio da árvore (Ipê-mirim) conforme IN nº 001/2021.'];
    D.tabela(240, 165, [140], [['NOTAS DO PASSEIO PÚBLICO']].concat(notas.map(n => [n])), { rh: 4.6, h: 2.1 });
    const gerais = [d._casa ? 'Planta baixa, cobertura e esquadrias na folha 02.' : 'Pré-projeto gerado do questionário. Planta, cortes e fachada', d._casa ? 'Cortes, fachada e perspectiva na folha 03.' : 'vêm no projeto completo.', 'Índices pela LC 5.478/2008 (zonas residenciais).', 'Conferir a zona na Certidão de Uso do Solo.', 'Beiral até 1,20 m não entra na taxa de ocupação.', 'Caixa de recarga: 1 m³ para cada 200 m² cobertos.', 'Medidas em metros. Conferir no local.'];
    D.tabela(390, 165, [125], [['NOTAS GERAIS']].concat(gerais.map(n => [n])), { rh: 4.6, h: 2.1 });
    if (o.alertas.length) { D.tabela(390, 120, [245], [['PONTOS PARA CONFERIR']].concat(o.alertas.slice(0, 6).map(a => [a.length > 120 ? a.slice(0, 118) + '…' : a])), { rh: 4.6, h: 1.9 }); }
    else D.tabela(520, 165, [115], [['CONFERÊNCIA'], ['Índices de Rio Verde atendidos.']], { rh: 4.6 });
    // ---------------- carimbo (coluna direita)
    const x = cx0, w = cx1 - cx0; let y = H - 10;
    const caixa = (h, titulo, linhas, opt = {}) => { y -= h; D.R(x, y, w, h, { w: 0.35, ly: 'CARIMBO' }); if (titulo) D.T(x + 2, y + h - 3.6, titulo, 2, { cor: '#555555' }); (linhas || []).forEach((t, i) => D.T(opt.c ? x + w / 2 : x + 2, y + h - 8.5 - i * (opt.lh || 4.6), t, opt.h || 2.8, { b: opt.b, al: opt.c ? 'c' : 'l' })); };
    y -= 22; marca(D, x, y, w, 22, d._casa ? 'IMPLANTAÇÃO, SITUAÇÃO E ÍNDICES' : 'PRÉ-PROJETO - IMPLANTAÇÃO E ÍNDICES');
    caixa(16, 'OBRA', [d.tipo === 'sobrado' ? 'RESIDÊNCIA UNIFAMILIAR - SOBRADO' : 'RESIDÊNCIA UNIFAMILIAR TÉRREA'], { b: 1 });
    caixa(20, 'PROPRIETÁRIO(S)', [String(d.proprietario || '').toUpperCase(), d.cpf ? 'CPF: ' + d.cpf : 'CPF:']);
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd. ' + d.quadra : '', d.lote ? 'Lt. ' + d.lote : ''].filter(Boolean).join(', ');
    caixa(20, 'ENDEREÇO', [end.toUpperCase().slice(0, 70), [d.bairro, 'RIO VERDE - GO'].filter(Boolean).join(' - ').toUpperCase()]);
    // situação sem escala
    y -= 92; D.R(x, y, w, 92, { w: 0.35, ly: 'CARIMBO' }); D.T(x + 2, y + 88.4, 'PLANTA DE SITUAÇÃO (SEM ESCALA)', 2, { cor: '#555555' });
    situacao(D, x + w / 2, y + 46, d, L);
    const ar = o.L ? [['Área do terreno', `${br(L.area)} m²`], [d._casa ? 'Área construída' : 'Área a construir (estimada)', `${br(o.areaCasa)} m²`], ['Projeção da edificação', `${br(o.proj)} m²`], ['Área permeável mínima', `${br(o.permMin)} m²`], ['Caixa de recarga', `${br(o.recarga)} m³`], ['Taxa de ocupação', `${br(o.to, 1)}%`], ['Coef. de aproveitamento', br(o.ca)]] : [['Área do terreno', '-']];
    y = D.tabela(x, y, [118, 67], [['QUADRO DE ÁREAS', '']].concat(ar), { rh: 5 });
    const zona = ZONAS[d.zona] || 'Não informada';
    y = D.tabela(x, y, [60, 40, 40, 45], [['Índice (' + zona + ')', 'Permitido', 'Projeto', 'Situação'],
      ['Ocupação', `${br(o.idx.to, 0)}%`, o.L ? `${br(o.to, 1)}%` : '-', o.L ? (o.to <= o.idx.to ? 'OK' : 'VER') : '-'],
      ['Aproveitamento', br(o.idx.ca, 1), o.L ? br(o.ca) : '-', o.L ? (o.ca <= o.idx.ca ? 'OK' : 'VER') : '-'],
      ['Permeabilidade', `${br(o.idx.perm, 0)}%`, o.L ? `${br(Math.max(0, o.permDisp) / L.area * 100, 1)}%` : '-', o.L ? (o.permDisp >= o.permMin ? 'OK' : 'VER') : '-'],
      ['Recuo frontal', `${br(RV.recF)} m`, `${br(o.rc.f)} m`, o.rc.f >= RV.recF ? 'OK' : 'VER']], { rh: 5 });
    const resp = d.resp || {};
    caixa(30, 'RESPONSÁVEL TÉCNICO', [String(resp.nome || '').toUpperCase(), resp.reg ? resp.reg : 'CREA:', 'ART nº:', '______________________________  (assinatura)'], { h: 2.4, lh: 4.6 });
    caixa(16, 'PROPRIETÁRIO', ['', '______________________________  (assinatura)'], { h: 2.4 });
    const hoje = new Date(), dt = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
    y -= 14; D.R(x, y, w, 14, { w: 0.35, ly: 'CARIMBO' }); [[0, 'ESCALA', o.L ? `1:${esc}` : '-'], [46, 'DATA', dt], [92, 'FOLHA', d._folha || '01/01'], [138, 'FORMATO', 'A1']].forEach(([dx, a, b]) => { if (dx) D.L(x + dx, y, x + dx, y + 14, { w: 0.18, ly: 'CARIMBO' }); D.T(x + dx + 2, y + 10, a, 2, { cor: '#555555' }); D.T(x + dx + 2, y + 3.5, b, 3, { b: 1 }); });
    D.R(x, 10, w, y - 10, { w: 0.35, ly: 'CARIMBO' }); D.T(x + 2, y - 3.6, 'APROVAÇÃO DA PREFEITURA', 2, { cor: '#555555' });
    return { D, esc };
  }
  function modeloEstreito(D, T, k, L, o, x0, y0, largM, profM, d) {
    // faixa de 1,50 m das janelas (lado oposto à parede encostada)
    const jan = o.ladoJanela, fx0 = jan === 'esq' ? 0 : L.W - RV.recL, fx1 = fx0 + RV.recL;
    const f0 = T([fx0, y0]), f1 = T([fx1, y0 + profM]);
    D.R(f0[0], f0[1], f1[0] - f0[0], f1[1] - f0[1], { w: 0.18, ly: 'RECUO', dash: [1.5, 1], cor: '#2e8b57' });
    D.T((f0[0] + f1[0]) / 2, (f0[1] + f1[1]) / 2, `FAIXA ${br(RV.recL)} m - JANELAS`, 1.9, { al: 'c', r: 90, b: 1, cor: '#2e8b57' });
    const wx = jan === 'esq' ? L.W : 0, w0 = T([wx, y0]), w1 = T([wx, y0 + profM]);
    D.T(w0[0] + (jan === 'esq' ? 12.5 : -12.5), (w0[1] + w1[1]) / 2, 'ENCOSTA NA DIVISA (PAREDE SEM JANELA)', 1.8, { al: 'c', r: jan === 'esq' ? -90 : 90 });
    // garagem descoberta no recuo da frente (placas de concreto com grama = área permeável)
    if (d.garagem !== 'nao' && y0 >= 4.99) {
      const gw = Math.min(2.6, L.W - 0.6), gx = jan === 'esq' ? L.W - 0.3 - gw : 0.3, g0 = T([gx, 0.15]), g1 = T([gx + gw, 0.15 + Math.min(5.0, y0 - 0.15)]);
      D.R(g0[0], g0[1], g1[0] - g0[0], g1[1] - g0[1], { w: 0.25, ly: 'GARAGEM', dash: [2, 1] });
      const gc = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
      D.T(gc[0], gc[1] + 1.5, 'GARAGEM', 2.2, { al: 'c', b: 1 }); D.T(gc[0], gc[1] - 1.8, 'DESCOBERTA', 2.0, { al: 'c' }); D.T(gc[0], gc[1] - 4.8, 'placas + grama', 1.7, { al: 'c', cor: '#2e8b57' });
      const cx = jan === 'esq' ? 0.25 : L.W - 1.25, cy = 0.6;
      if (L.W - gw - 0.6 >= 1.2) { const c0 = T([cx, cy]), c1 = T([cx + 1.0, cy + 1.0]); D.R(c0[0], c0[1], c1[0] - c0[0], c1[1] - c0[1], { w: 0.25, ly: 'RECARGA', fill: '#e3f2fd' }); D.L(c0[0], c0[1], c1[0], c1[1], { w: 0.13, ly: 'RECARGA' }); D.L(c0[0], c1[1], c1[0], c0[1], { w: 0.13, ly: 'RECARGA' }); D.T(c1[0] + (jan === 'esq' ? 1.2 : -11.5), (c0[1] + c1[1]) / 2 - 0.7, 'CX. RECARGA', 1.6, { b: 1 }); }
    }
  }
  function arvore(D, cx, cy, r) {
    const p = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, rr = r * (i % 2 ? 0.86 : 1); p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    D.P(p, { w: 0.25, ly: 'ARVORE', fill: '#d8ecd2', cor: '#2e7d32' }); D.C(cx, cy, r * 0.12, { w: 0.25, ly: 'ARVORE', cor: '#5d4037' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; D.L(cx + Math.cos(a) * r * 0.15, cy + Math.sin(a) * r * 0.15, cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, { w: 0.13, ly: 'ARVORE', cor: '#2e7d32' }); }
  }
  // rosa dos ventos (modelo do Willian): 4 pontas longas e 4 diagonais, metade preta e metade branca,
  // aros finos e o N em negrito. Vetor puro: sai igual no SVG, no PDF e no DWG (triângulos pretos viram SOLID).
  function norte(D, cx, cy, rumo, R = 9) {
    const a = (-90 + rumo) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const Q = (e, n) => [cx + n * ux - e * vx, cy + n * uy - e * vy];
    const pol = (ang, r) => { const t = ang * Math.PI / 180; return Q(Math.sin(t) * r * R, Math.cos(t) * r * R); };
    const C0 = [cx, cy], sd = 0.2, wO = R > 12 ? 0.25 : 0.18, wF = R > 12 ? 0.18 : 0.13;
    const tri = (p, preto) => D.P(p, preto ? { w: wO, fill: '#111111', sol: 1 } : { w: wO, fill: '#ffffff' });
    const arco = (r, a0, a1) => { const p = []; for (let g = a0; g <= a1 + 1e-6; g += Math.max(2, (a1 - a0) / 10)) p.push(pol(Math.min(g, a1), r)); if (p.length > 1) D.P(p, { w: wF, c: false }); };
    // aros (com folga onde passam as pontas)
    const aro = (r, fc, fd) => { for (let k = 0; k < 8; k++) { const g = k * 45, f = k % 2 ? fd : fc, g2 = (k + 1) * 45, f2 = (k + 1) % 2 ? fd : fc; arco(r, g + f, g2 - f2); } };
    aro(0.74, 6, 7); aro(0.5, 11, 14); aro(0.45, 11, 14);
    // pontas diagonais (atrás): base apoiada nas bordas das pontas principais
    const S = g => pol(g, sd); // vértices junto ao centro, nas diagonais
    const borda = (gTip, gS, t) => { const A = pol(gTip, 1), B = S(gS); return [B[0] + (A[0] - B[0]) * t, B[1] + (A[1] - B[1]) * t]; };
    for (const [g, gp] of [[45, 90], [135, 90], [225, 270], [315, 270]]) { // gp: ponta principal do lado da metade preta
      const tip = pol(g, 0.78), s0 = S(g), b1 = borda(g - 45, g, 0.25), b2 = borda((g + 45) % 360, g, 0.25);
      const preto = (g - 45) % 360 === gp ? b1 : b2, branco = preto === b1 ? b2 : b1;
      tri([tip, s0, branco], 0); tri([tip, s0, preto], 1);
    }
    // pontas principais: N esquerda preta, L de baixo preta, S esquerda preta, O de cima preta
    tri([pol(0, 1), C0, S(315)], 1); tri([pol(0, 1), C0, S(45)], 0);
    tri([pol(90, 1), C0, S(135)], 1); tri([pol(90, 1), C0, S(45)], 0);
    tri([pol(180, 1), C0, S(225)], 1); tri([pol(180, 1), C0, S(135)], 0);
    tri([pol(270, 1), C0, S(315)], 1); tri([pol(270, 1), C0, S(225)], 0);
    const hN = Math.max(2.6, R * 0.34), pN = pol(0, 1 + 0.12 + hN / R * 0.55);
    D.T(pN[0], pN[1] - hN * 0.4, 'N', hN, { al: 'c', b: 1 });
  }
  function situacao(D, cx, cy, d, L) {
    const w = 40, h = L ? Math.min(52, Math.max(30, w * (Math.max(L.Le, L.Ld) / L.W))) : 50, x0 = cx - w / 2, y0 = cy - h / 2 + 4;
    const nb = (x, ttl) => { D.R(x, y0, w * 0.7, h, { w: 0.18, ly: 'CARIMBO' }); D.T(x + w * 0.35, y0 + h / 2, String(ttl || '').toUpperCase().slice(0, 14), 1.8, { al: 'c', r: 90 }); };
    nb(x0 - w * 0.7, d.conf_esq); nb(x0 + w, d.conf_dir);
    D.R(x0 - w * 0.7, y0 + h, w * 2.4, 12, { w: 0.18, ly: 'CARIMBO' }); D.T(cx, y0 + h + 5, String(d.conf_fundo || '').toUpperCase().slice(0, 30), 1.8, { al: 'c' });
    const lp = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
    D.P(lp, { w: 0.5, ly: 'CARIMBO', fill: '#eeeeee' }); D.hach(lp, Math.PI / 4, 2, { ly: 'HACH', cor: '#888888' });
    D.R(cx - 15, y0 + h / 2 - 7, 30, 14, { w: 0.13, fill: '#ffffff' });
    D.T(cx, y0 + h / 2 + 2.6, `LOTE ${String(d.lote || '-').toUpperCase()}`, 2.2, { al: 'c', b: 1 }); D.T(cx, y0 + h / 2 - 1.2, `QUADRA ${String(d.quadra || '-').toUpperCase()}`, 2, { al: 'c' }); if (L) D.T(cx, y0 + h / 2 - 4.8, `${br(L.area)} m²`, 2, { al: 'c' });
    if (L) { D.T(cx, y0 - 3, `${br(L.W)}`, 1.8, { al: 'c' }); D.T(x0 - 1.5, y0 + h / 2, `${br(L.Le)}`, 1.8, { al: 'c', r: 90 }); }
    D.L(x0 - w * 0.9, y0 - 6, x0 + w * 1.9, y0 - 6, { w: 0.25, ly: 'CARIMBO' }); D.L(x0 - w * 0.9, y0 - 14, x0 + w * 1.9, y0 - 14, { w: 0.25, ly: 'CARIMBO' });
    D.T(cx, y0 - 11.3, String(d.rua || 'RUA').toUpperCase().slice(0, 40), 2.2, { al: 'c', b: 1 });
    if (d.esquina === 'sim' && d.rua2) { D.T(x0 + w * 1.85, y0 + h / 2, String(d.rua2).toUpperCase().slice(0, 30), 2, { al: 'c', r: 90, b: 1 }); }
    norte(D, cx - 76, cy + 30, RUMO[d.rumo] ?? 180);
  }


  // ---------- logo WF Engenharia (vetor: sai igual no SVG, no PDF e no DWG) ----------
  function logoWF(D, x, y, w, h) { // caixa x,y (canto de baixo) w,h em mm
    const AZ = '#2563eb', ES = '#0f172a', CZ = '#5b6b82';
    const s = Math.min(h - 4, 22), qx = x + 6, qy = y + (h - s) / 2, r = s * 0.12;
    const arco = []; // quadrado de cantos arredondados
    [[qx + s - r, qy + r, -90], [qx + s - r, qy + s - r, 0], [qx + r, qy + s - r, 90], [qx + r, qy + r, 180]].forEach(([cx, cy, a0]) => { for (let k = 0; k <= 6; k++) { const a = (a0 + k * 15) * Math.PI / 180; arco.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
    D.P(arco, { w: 0.7, cor: AZ, ly: 'LOGO' });
    const mx = qx + s / 2, top = qy + s * 0.86, pv = qy + s * 0.74, pe = qy + s * 0.2;
    D.L(mx, top, mx, pv + s * 0.06, { w: 1.1, cor: ES, ly: 'LOGO' });
    D.C(mx, pv, s * 0.045, { w: 0.5, cor: ES, ly: 'LOGO', fill: '#ffffff' });
    D.L(mx - s * 0.02, pv - s * 0.04, mx - s * 0.24, pe, { w: 0.9, cor: ES, ly: 'LOGO' });
    D.L(mx + s * 0.02, pv - s * 0.04, mx + s * 0.22, pe + s * 0.02, { w: 0.9, cor: ES, ly: 'LOGO' });
    D.P([[mx + s * 0.19, pe + s * 0.07], [mx + s * 0.25, pe + s * 0.08], [mx + s * 0.235, pe - s * 0.01]], { w: 0.2, cor: AZ, fill: AZ, ly: 'LOGO' });
    D.L(mx - s * 0.155, pe + s * 0.21, mx + s * 0.155, pe + s * 0.21, { w: 0.6, cor: ES, ly: 'LOGO' });
    const ar = []; for (let k = 0; k <= 16; k++) { const a = (200 + k * 140 / 16) * Math.PI / 180; ar.push([mx + Math.cos(a) * s * 0.34, pe + s * 0.27 + Math.sin(a) * s * 0.34]); }
    D.P(ar, { c: false, w: 0.6, cor: AZ, ly: 'LOGO' });
    const tx = qx + s + 6, hw = s * 0.42;
    D.T(tx, qy + s * 0.5, 'W', hw, { b: 1, cor: ES, ly: 'LOGO' }); D.T(tx + hw * 1.33, qy + s * 0.5, 'F', hw, { b: 1, cor: AZ, ly: 'LOGO' });
    D.T(tx, qy + s * 0.2, 'ENGENHARIA', s * 0.16, { b: 1, cor: ES, ly: 'LOGO' });
    D.T(tx, qy + s * 0.04, 'PROJETOS · OBRAS · REGULARIZAÇÃO', s * 0.075, { b: 1, cor: CZ, ly: 'LOGO' });
  }

  // ---------- marca do escritório (WF Engenharia) no carimbo ----------
  const LOGO_SRC = '/projeto/img/wf-logo.png?v=1', LOGO_R = 900 / 329;
  let LOGO = null, logoP = null;
  function logo() {
    return logoP ||= (async () => {
      try {
        const base = (typeof location !== 'undefined' && /^https?:/.test(location.origin || '')) ? location.origin : 'https://editoradigital.github.io';
        const r = await fetch(base + LOGO_SRC); if (!r.ok) throw 0;
        const u = new Uint8Array(await r.arrayBuffer()); let b = '';
        for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
        return (LOGO = 'data:image/png;base64,' + btoa(b));
      } catch { logoP = null; return null; }
    })();
  }
  if (typeof fetch === 'function') logo();
  function marca(D, x, y, w, h, conteudo) { // bloco de 22 mm: logo à esquerda, tipo de folha à direita
    D.R(x, y, w, h, { w: 0.35, ly: 'CARIMBO' });
    const lh = h - 6, lw = lh * LOGO_R, dv = x + lw + 9;
    D.I(x + 4.5, y + 3, lw, lh, { alt: 'WF ENGENHARIA' });
    D.L(dv, y + 3, dv, y + h - 3, { w: 0.18, ly: 'CARIMBO' });
    const cxm = (dv + x + w) / 2;
    D.T(cxm, y + h - 8, 'PROJETO ARQUITETÔNICO', 2.2, { al: 'c', cor: '#555555' });
    D.T(cxm, y + 5.5, conteudo, 3.2, { al: 'c', b: 1 });
  }

  // ---------- saídas ----------
  const FONTE = 0.72; // altura da maiúscula / corpo
  function svg(D) {
    const H = 594, o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 841 594" style="background:#fff;width:100%;height:auto;display:block" font-family="Helvetica,Arial,sans-serif">`];
    const da = e => e.dash ? ` stroke-dasharray="${e.dash.join(' ')}"` : '';
    for (const e of D.e) {
      const st = e.cor || '#111111';
      if (e.t === 'L') o.push(`<line x1="${e.a[0].toFixed(2)}" y1="${(H - e.a[1]).toFixed(2)}" x2="${e.a[2].toFixed(2)}" y2="${(H - e.a[3]).toFixed(2)}" stroke="${st}" stroke-width="${e.w}"${da(e)}/>`);
      else if (e.t === 'P') o.push(`<${e.c ? 'polygon' : 'polyline'} points="${e.p.map(p => p[0].toFixed(2) + ',' + (H - p[1]).toFixed(2)).join(' ')}" fill="${e.fill || 'none'}" stroke="${st}" stroke-width="${e.w}"${da(e)}/>`);
      else if (e.t === 'C') o.push(`<circle cx="${e.x.toFixed(2)}" cy="${(H - e.y).toFixed(2)}" r="${e.r.toFixed(2)}" fill="${e.fill || 'none'}" stroke="${st}" stroke-width="${e.w}"/>`);
      else if (e.t === 'I') o.push(`<image href="${LOGO || LOGO_SRC}" x="${e.x.toFixed(2)}" y="${(H - e.y - e.h).toFixed(2)}" width="${e.w.toFixed(2)}" height="${e.h.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`);
      else if (e.t === 'T') o.push(`<text x="${e.x.toFixed(2)}" y="${(H - e.y).toFixed(2)}" font-size="${(e.h / FONTE).toFixed(2)}" fill="${e.cor || '#111111'}" text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[e.al]}"${e.b ? ' font-weight="bold"' : ''}${e.r ? ` transform="rotate(${-e.r} ${e.x.toFixed(2)} ${(H - e.y).toFixed(2)})"` : ''}>${esc(e.s)}</text>`);
    }
    o.push('</svg>'); return o.join('');
  }
  let jspdfP = null;
  const carregarJsPdf = () => jspdfP ||= new Promise((ok, err) => { if (window.jspdf) return ok(window.jspdf); const s = document.createElement('script'); s.src = '/vendor/jspdf.umd.min.js'; s.onload = () => ok(window.jspdf); s.onerror = () => { jspdfP = null; err(new Error('Não consegui carregar o gerador de PDF.')); }; document.head.appendChild(s); });
  async function pdf(Ds, titulo) {
    const { jsPDF } = await carregarJsPdf();
    const lg = await logo();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a1' }), H = 594;
    doc.setProperties({ title: titulo, creator: 'Projeto Arquitetônico' });
    (Array.isArray(Ds) ? Ds : [Ds]).forEach((D, pg) => { if (pg) doc.addPage('a1', 'landscape');
    const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    for (const e of D.e) {
      const st = rgb(e.cor || '#111111'); doc.setDrawColor(...st); doc.setLineWidth(e.w || 0.25);
      doc.setLineDashPattern(e.dash || [], 0);
      if (e.t === 'L') doc.line(e.a[0], H - e.a[1], e.a[2], H - e.a[3]);
      else if (e.t === 'P') {
        const p = e.p.map(q => [q[0], H - q[1]]), dl = p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]);
        if (e.fill) doc.setFillColor(...rgb(e.fill));
        doc.lines(dl, p[0][0], p[0][1], [1, 1], e.fill ? 'FD' : 'S', e.c);
      } else if (e.t === 'C') { if (e.fill) doc.setFillColor(...rgb(e.fill)); doc.circle(e.x, H - e.y, e.r, e.fill ? 'FD' : 'S'); }
      else if (e.t === 'I') {
        if (lg) doc.addImage(lg, 'PNG', e.x, H - e.y - e.h, e.w, e.h, 'wflogo', 'FAST');
        else { doc.setFont('helvetica', 'bold'); doc.setFontSize(5 / FONTE * 2.8346); doc.setTextColor(17, 17, 17); doc.text(e.alt || '', e.x + e.w / 2, H - e.y - e.h / 2 + 2, { align: 'center' }); }
      }
      else if (e.t === 'T') {
        doc.setFont('helvetica', e.b ? 'bold' : 'normal'); doc.setFontSize(e.h / FONTE * 2.8346); doc.setTextColor(...rgb(e.cor || '#111111'));
        const opt = { angle: e.r || 0 }; if (e.al !== 'l') opt.align = e.al === 'c' ? 'center' : 'right';
        if (e.r && e.al !== 'l') { // jsPDF não alinha texto girado: desloca na mão
          const wd = doc.getTextWidth(e.s) * (e.al === 'c' ? 0.5 : 1), a = e.r * Math.PI / 180;
          doc.text(e.s, e.x - Math.cos(a) * wd, H - e.y + Math.sin(a) * wd, { angle: e.r });
        } else doc.text(e.s, e.x, H - e.y, opt);
      }
    }
    doc.setLineDashPattern([], 0); });
    return new Blob([doc.output('arraybuffer')], { type: 'application/pdf' });
  }
  function dxf(D, esc) {
    const k = esc / 1000; // folha em mm vira metros: a implantação fica em tamanho real
    const els = D.e.flatMap(e => { if (e.t !== 'I') return [e]; const t = new Desenho(); logoWF(t, e.x - 6, e.y - 2, e.w + 12, e.h + 4); return t.e; }); // no DWG a marca sai em vetor
    const lay = [...new Set(els.map(e => e.ly || '0'))];
    const cores = { LOTE: 7, RECUO: 1, EDIF: 8, HACH: 9, CALCADA: 33, ARVORE: 3, PERM: 3, COTA: 4, TEXTO: 7, CARIMBO: 7, MOLDURA: 7, LOGO: 5 };
    const u = s => String(s).replace(/[^\x20-\x7e]/g, c => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
    const o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$DWGCODEPAGE', '3', 'ANSI_1252', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LTYPE', '70', '2', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0.0',
      '0', 'LTYPE', '2', 'TRACO', '70', '0', '3', '__ __ __', '72', '65', '73', '2', '40', (0.45 * esc / 100).toFixed(3), '49', (0.3 * esc / 100).toFixed(3), '49', (-0.15 * esc / 100).toFixed(3), '0', 'ENDTAB',
      '0', 'TABLE', '2', 'LAYER', '70', String(lay.length)];
    for (const l of lay) o.push('0', 'LAYER', '2', l, '70', '0', '62', String(cores[l] || 7), '6', 'CONTINUOUS');
    o.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
    const f = v => (v * k).toFixed(4);
    for (const e of els) {
      const base = ['8', e.ly || '0']; if (e.dash) base.push('6', 'TRACO');
      if (e.t === 'L') o.push('0', 'LINE', ...base, '10', f(e.a[0]), '20', f(e.a[1]), '30', '0', '11', f(e.a[2]), '21', f(e.a[3]), '31', '0');
      else if (e.t === 'P') { if (e.sol && e.p.length === 3) o.push('0', 'SOLID', ...base, '10', f(e.p[0][0]), '20', f(e.p[0][1]), '30', '0', '11', f(e.p[1][0]), '21', f(e.p[1][1]), '31', '0', '12', f(e.p[2][0]), '22', f(e.p[2][1]), '32', '0', '13', f(e.p[2][0]), '23', f(e.p[2][1]), '33', '0'); o.push('0', 'POLYLINE', ...base, '66', '1', '10', '0', '20', '0', '30', '0', '70', e.c ? '1' : '0'); for (const p of e.p) o.push('0', 'VERTEX', '8', e.ly || '0', '10', f(p[0]), '20', f(p[1]), '30', '0'); o.push('0', 'SEQEND', '8', e.ly || '0'); }
      else if (e.t === 'C') o.push('0', 'CIRCLE', ...base, '10', f(e.x), '20', f(e.y), '30', '0', '40', f(e.r));
      else if (e.t === 'T') { const al = { l: 0, c: 1, r: 2 }[e.al]; o.push('0', 'TEXT', ...base, '10', f(e.x), '20', f(e.y), '30', '0', '40', f(e.h), '1', u(e.s)); if (e.r) o.push('50', String(e.r)); if (al) o.push('72', String(al), '11', f(e.x), '21', f(e.y), '31', '0'); }
    }
    o.push('0', 'ENDSEC', '0', 'EOF');
    return new Blob([o.join('\r\n')], { type: 'application/dxf' });
  }
  function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const nomeArq = d => ('PRE_PROJETO_' + [d.proprietario, 'QD' + (d.quadra || ''), 'LT' + (d.lote || '')].join('_')).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_]+/g, '_').toUpperCase().slice(0, 60);

  // ---------- fotos do rascunho ----------
  async function comprimir(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error('Não consegui abrir a foto.')); i.src = url; });
      const m = 1800, s = Math.min(1, m / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.78, out = c.toDataURL('image/jpeg', q); while (out.length > 1500000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      return out;
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- telas ----------
  const CSS = `<style>.rv h1{margin:0 0 4px}.rv fieldset{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px 14px;margin:14px 0}.rv legend{font-weight:700;padding:0 6px}
.rv .g2{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.rv label{display:flex;flex-direction:column;gap:4px;font-size:.88rem}.rv label small{color:var(--muted);font-weight:500}.rv .rot{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rv .g2{align-items:end}
.rv input,.rv select,.rv textarea{font:inherit;font-weight:600;padding:9px 10px;border-radius:10px;border:1px solid var(--line,#ccc);background:#fff;color:#111;width:100%;box-sizing:border-box}
.rv input::placeholder,.rv textarea::placeholder{color:#8a8f98;font-weight:400}.rv .amb{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}.rv .amb label{flex-direction:row;align-items:center;justify-content:space-between}.rv .amb input{width:64px}
.rv .fotos{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.rv .fotos figure{margin:0;position:relative}.rv .fotos img{width:110px;height:110px;object-fit:cover;border-radius:10px;border:1px solid var(--line,#ddd)}
.rv .fotos button{position:absolute;top:4px;right:4px;border:0;border-radius:50%;width:26px;height:26px;background:#000a;color:#fff;cursor:pointer}
.rv .bts{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-top:10px}.rv .alerta{background:#fff4e5;color:#7a4a00;border-radius:10px;padding:8px 10px;margin:6px 0;font-size:.88rem}
.rv .okk{background:#e8f6ec;color:#185c2c;border-radius:10px;padding:8px 10px;font-size:.88rem}.rv .prev{border:1px solid var(--line,#ddd);border-radius:10px;overflow:hidden;margin-top:10px}
.rv .num{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-top:8px}.rv .num div{background:var(--card2,#f6f6f8);border-radius:10px;padding:8px}.rv .num b{display:block;font-size:1.05rem}
.rv .lista .card{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 0}.rv .st{font-size:.78rem;padding:3px 8px;border-radius:99px;background:#eee;color:#333;white-space:nowrap}
.rv .lt2{display:grid;grid-template-columns:1fr 1.1fr 1fr;grid-template-areas:"fu fu fu" "le c ri" "ru ru ru";gap:10px;align-items:center;margin-top:6px}
.rv .lf b{font-size:.8rem;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em}.rv .lf{display:flex;flex-direction:column;gap:6px;min-width:0}
.rv .fu{grid-area:fu;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:center}.rv .le{grid-area:le}.rv .ri{grid-area:ri}.rv .lt2>.c{grid-area:c}
.rv .ru{grid-area:ru;flex-direction:row;align-items:center;justify-content:center;padding:10px;border-radius:10px;background:rgba(100,116,139,.14);border-top:3px solid #94a3b8}
.rv .fu .mm,.rv .ru .mm{width:96px;flex:none}.rv .fu .vz{width:130px;flex:none}.rv .cal{font-size:.8rem;color:var(--muted)}
.rv .mm{display:block;position:relative}.rv .mm input{padding-right:26px}.rv .mm span{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#6b7280;font-weight:700;font-size:.85rem;pointer-events:none}
.rv .lt2 input{padding:8px 9px}.rv .lt2>.c{border:2px dashed #22a05a;border-radius:8px;min-height:130px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:.85rem;padding:6px;background:rgba(34,160,90,.08)}
.rv .ck{flex-direction:row!important;align-items:center;gap:8px;margin-top:10px}.rv .ck input{width:auto}.rv details.aj{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px 14px;margin:14px 0}.rv details.aj summary{font-weight:700;cursor:pointer}
.rv .st.info{background:#e6f0ff;color:#174a9c}.rv .st.ok{background:#e3f6e8;color:#17663a}.rv .st.aviso{background:#fff1dc;color:#8a5200}.rv .dica{font-size:.85rem;color:var(--muted)}</style>`;
  const selo = s => { const [t, c] = ST[s] || [s, '']; return `<span class="st ${c}">${t}</span>`; };

  async function telaLista() {
    let rows = [];
    try { const { data } = await sb().from('projetos_pedidos').select('id,titulo,status,atualizado_em').order('atualizado_em', { ascending: false }).limit(60); rows = data || []; } catch { rows = []; }
    const it = rows.map(r => `<a class="card" href="#/projetos/rv/${r.id}"><div><b>${esc(r.titulo || 'Sem nome')}</b><div class="muted" style="font-size:.82rem">${new Date(r.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div></div>${selo(r.status)}</a>`).join('');
    return `${CSS}<div class="rv"><h1>Projeto padrão prefeitura</h1><p class="muted">Rio Verde - GO. Só você vê esta área.</p>
<a class="btn buy" href="#/projetos/rv/novo">+ Novo projeto</a><div class="lista">${it || '<p class="muted">Nenhum projeto ainda.</p>'}</div></div>`;
  }

  const CAMPOS = ['proprietario', 'cpf', 'rua', 'numero', 'quadra', 'lote', 'bairro', 'zona', 'esquina', 'rua2', 'rumo', 'testada', 'fundo', 'lado_esq', 'lado_dir', 'medidas_no_rascunho', 'conf_esq', 'conf_dir', 'conf_fundo', 'calcada', 'arvore',
    'tipo', 'padrao', 'area_casa', 'rec_frente', 'rec_esq', 'rec_dir', 'rec_fundo', 'garagem', 'vagas', 'lado_garagem', 'servico_tipo', 'telhado', 'inclinacao', 'cai_para', 'pe_direito', 'outros', 'obs', 'i_to', 'i_ca', 'i_perm', ...AMB.map(a => 'a_' + a[0])];
  const inp = (n, rot, d, o = {}) => `<label><span class="rot">${rot}${o.dica ? ` <small>${o.dica}</small>` : ''}</span><input name="${n}" value="${esc(d[n] ?? o.v ?? '')}" ${o.num ? 'inputmode="decimal"' : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}></label>`;
  const mm = (n, ph, d) => `<label class="mm"><input name="${n}" inputmode="decimal" placeholder="${ph}" value="${esc(d[n] ?? '')}" aria-label="Medida em metros"><span>m</span></label>`;
  const vz = (n, d) => `<input class="vz" name="${n}" placeholder="Vizinho" value="${esc(d[n] ?? '')}" aria-label="Vizinho deste lado">`;
  const sel = (n, rot, d, ops, v) => `<label>${rot}<select name="${n}">${Object.entries(ops).map(([k, t]) => `<option value="${k}"${(d[n] ?? v) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;

  async function telaForm(id) {
    let p = { id: null, status: 'rascunho', dados: {}, obs: '' }, fotos = [], arq = null;
    if (id && id !== 'novo') {
      const { data, error } = await sb().from('projetos_pedidos').select('*').eq('id', id).single();
      if (error || !data) return `<p class="empty">Projeto não encontrado.</p>`;
      p = data;
      const fr = await sb().from('projetos_fotos').select('id,img').eq('pedido_id', id).order('criado_em'); fotos = fr.data || [];
      if (p.projeto_id) { const ar = await sb().from('projetos_arq').select('id,nome,dxf').eq('id', p.projeto_id).maybeSingle(); arq = ar.data; }
    }
    const d = p.dados || {}; let resp = {}; try { resp = JSON.parse(localStorage.getItem('rv_resp') || '{}'); } catch { }
    const travado = ['enviado', 'gerando'].includes(p.status);
    setTimeout(() => iniciar(p.id), 30);
    return `${CSS}<form class="rv" id="frv" data-id="${esc(p.id || '')}" autocomplete="off"><h1>${p.id ? esc(p.titulo || 'Projeto') : 'Novo projeto'}</h1>
<p class="muted">Padrão Prefeitura de Rio Verde - GO. ${selo(p.status)}</p>
${p.id ? `<p><a class="btn ghost" href="#/projetos/rvcompra/${esc(p.id)}">Ver tela pós-compra (prévia, só você)</a></p>` : ''}
${p.status === 'pronto' && arq ? `<div class="okk"><b>Projeto completo pronto.</b><div class="bts"><button type="button" class="btn buy" onclick="__abrirProjeto('${esc(arq.id)}',this)">Abrir projeto (PDF)</button>${arq.dxf ? `<button type="button" class="btn" data-rvdxf="${esc(arq.id)}">Baixar DXF</button>` : ''}</div></div>` : ''}
${p.status === 'ajuste' && p.obs ? `<div class="alerta"><b>O Claude pediu:</b> ${esc(p.obs)}</div>` : ''}
${travado ? '<div class="alerta">Enviado para o Claude desenhar. Para mudar algo, toque em "Voltar para rascunho" no fim da página.</div>' : ''}
<fieldset><legend>1. Proprietário e endereço</legend><div class="g2">${inp('proprietario', 'Nome do proprietário', d)}${inp('cpf', 'CPF', d, { dica: '(opcional)' })}${inp('rua', 'Rua', d, { ph: 'Rua ...' })}${inp('numero', 'Número', d, { dica: '(se tiver)' })}${inp('quadra', 'Quadra', d)}${inp('lote', 'Lote', d)}${inp('bairro', 'Bairro / loteamento', d)}</div></fieldset>
<fieldset><legend>2. Lote</legend><p class="dica">Visto da rua, de frente para o lote.</p>
<div class="lt2"><div class="lf fu"><b>Fundo</b>${mm('fundo', '10,00', d)}${vz('conf_fundo', d)}</div>
<div class="lf le"><b>Esquerdo</b>${mm('lado_esq', '25,00', d)}${vz('conf_esq', d)}</div><div class="c" id="rvlt">Terreno</div><div class="lf ri"><b>Direito</b>${mm('lado_dir', '25,00', d)}${vz('conf_dir', d)}</div>
<div class="lf ru"><b>Rua</b>${mm('testada', '10,00', d)}<span class="cal">calçada 2,50 m</span></div></div>
<label class="ck"><input type="checkbox" name="medidas_no_rascunho"${d.medidas_no_rascunho ? ' checked' : ''}> As medidas estão no rascunho</label></fieldset>
<fieldset><legend>3. Casa</legend><div class="g2">${sel('tipo', 'Tipo', d, { terrea: 'Térrea', sobrado: 'Sobrado' }, 'terrea')}${sel('padrao', 'Padrão', d, { baixo: 'Baixo', medio: 'Médio', alto: 'Alto' }, 'medio')}${inp('area_casa', 'Área da casa (m²)', d, { num: 1, ph: '70' })}${sel('telhado', 'Cobertura', d, Object.fromEntries(Object.entries(TELHA).map(([k, v]) => [k, v[0]])), 'fibro')}${sel('garagem', 'Garagem', d, { descoberta: 'Descoberta', coberta: 'Coberta', nao: 'Não tem' }, 'descoberta')}${sel('lado_garagem', 'Lado da garagem', d, { esq: 'Esquerdo', dir: 'Direito' }, 'esq')}</div>
<label style="margin-top:10px">Observações <small>(opcional)</small><textarea name="obs" rows="2" placeholder="Ex.: cozinha americana, suíte no fundo">${esc(d.obs || '')}</textarea></label></fieldset>
<fieldset><legend>4. Rascunho à mão (opcional)</legend><p class="dica">Tire a foto do papel de cima, com boa luz. Pode mandar até 4 fotos.</p>
<div class="bts"><label class="btn" style="flex-direction:row;position:relative">Tirar foto<input type="file" accept="image/*" capture="environment" data-rvfoto style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden"></label><label class="btn ghost" style="flex-direction:row;position:relative">Escolher da galeria<input type="file" accept="image/*" multiple data-rvfoto style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden"></label></div>
<div class="fotos" id="rvfotos">${fotos.map(f => `<figure><img src="${f.img}" alt="Rascunho"><button type="button" data-rvdelfoto="${f.id}" aria-label="Apagar foto">×</button></figure>`).join('')}</div></fieldset>
<details class="aj"><summary>Ajustes técnicos <small>(já vem no padrão de Rio Verde)</small></summary>
<div class="g2" style="margin-top:10px">${sel('zona', 'Zona (Certidão de Uso do Solo)', d, ZONAS, 'ns')}${sel('esquina', 'Lote de esquina?', d, { nao: 'Não', sim: 'Sim' }, 'nao')}${inp('rua2', 'Rua da lateral (se esquina)', d)}${sel('rumo', 'A frente do lote fica virada para', d, RUMO_TXT, 'S')}
${inp('pe_direito', 'Pé-direito (m)', d, { num: 1, v: '2,80' })}${inp('inclinacao', 'Inclinação do telhado (%)', d, { num: 1, dica: '(vazio = padrão)' })}${sel('cai_para', 'Água do telhado cai para', d, { frente: 'Frente', fundo: 'Fundo', esq: 'Lado esquerdo', dir: 'Lado direito' }, 'fundo')}${inp('vagas', 'Vagas', d, { num: 1, v: '1' })}${sel('servico_tipo', 'Área de serviço', d, { coberta: 'Coberta', descoberta: 'Descoberta' }, 'coberta')}${sel('arvore', 'Árvore na calçada', d, { sim: 'Sim, pequeno porte', nao: 'Não' }, 'sim')}
${inp('rec_frente', 'Recuo frente (m)', d, { num: 1, v: '3,00' })}${inp('rec_esq', 'Recuo esquerdo (m)', d, { num: 1, v: '1,50' })}${inp('rec_dir', 'Recuo direito (m)', d, { num: 1, v: '1,50' })}${inp('rec_fundo', 'Recuo fundo (m)', d, { num: 1, v: '1,50' })}
${inp('i_to', 'Ocupação máx. (%)', d, { num: 1, v: String(RV.to) })}${inp('i_ca', 'Aproveitamento', d, { num: 1, v: String(RV.ca) })}${inp('i_perm', 'Permeável mín. (%)', d, { num: 1, v: String(RV.perm) })}
<label>Responsável técnico<input name="resp_nome" value="${esc(resp.nome || '')}"></label><label>CREA<input name="resp_reg" value="${esc(resp.reg || '')}" placeholder="CREA-GO ..."></label></div>
<p class="dica">Recuos: lados e fundo 1,50 com janela, ou 0 (na divisa) com parede sem abertura. Responsável técnico fica guardado só neste aparelho.</p></details>
<fieldset><legend>Conferência automática</legend><div id="rvconf"></div><div class="prev" id="rvprev"></div></fieldset>
<div class="bts"><button type="button" class="btn" data-rvsalvar>Salvar</button><button type="button" class="btn" data-rvpdf>Baixar pré-projeto (PDF)</button><button type="button" class="btn" data-rvdxfpre>Baixar pré-projeto (DXF)</button>
${travado ? '<button type="button" class="btn ghost" data-rvvoltar>Voltar para rascunho</button>' : '<button type="button" class="btn buy" data-rvenviar>Enviar para o Claude desenhar</button>'}${p.id ? '<button type="button" class="btn ghost" data-rvapagar>Apagar projeto</button>' : ''}</div>
<p class="dica">O pré-projeto sai na hora, aqui no celular. Planta, cortes, fachada e 3D: toque em Enviar e me peça no chat "desenha o projeto de Rio Verde".</p></form>`;
  }

  function lerForm(f) {
    const d = {};
    for (const n of CAMPOS) { const el = f.elements[n]; if (!el) continue; d[n] = el.type === 'checkbox' ? el.checked : el.value.trim(); }
    d.resp = { nome: f.elements.resp_nome.value.trim(), reg: f.elements.resp_reg.value.trim() };
    return d;
  }
  function titulo(d) { return [d.proprietario || 'Sem nome', d.quadra ? 'Qd ' + d.quadra : '', d.lote ? 'Lt ' + d.lote : ''].filter(Boolean).join(' · '); }
  function atualizar(f) {
    const d = lerForm(f), o = calc(d);
    const box = document.getElementById('rvconf'), pv = document.getElementById('rvprev'); if (!box) return;
    const lt = document.getElementById('rvlt'); if (lt) lt.innerHTML = o.L ? `Terreno<br><b>${br(o.L.area)} m²</b>` : 'Terreno';
    if (!o.L) { box.innerHTML = '<p class="dica">Preencha frente, fundo e lados do lote para conferir.</p>'; pv.innerHTML = ''; return; }
    box.innerHTML = `<div class="num"><div>Terreno<b>${br(o.L.area)} m²</b></div><div>Casa (estimada)<b>${br(o.areaCasa, 0)} m²</b></div><div>Ocupação<b>${br(o.to, 1)}%</b></div><div>Permeável mín.<b>${br(o.permMin, 1)} m²</b></div><div>Caixa de recarga<b>${br(o.recarga)} m³</b></div><div>Cabe nos recuos<b>${br(o.areaEdif, 0)} m²</b></div></div>
${o.alertas.length ? o.alertas.map(a => `<div class="alerta">${esc(a)}</div>`).join('') : '<div class="okk" style="margin-top:8px">Dentro dos índices de Rio Verde.</div>'}`;
    pv.innerHTML = svg(folha(d, o).D);
  }
  async function salvar(f, status) {
    const d = lerForm(f); localStorage.setItem('rv_resp', JSON.stringify(d.resp)); const dados = { ...d }; delete dados.resp;
    const row = { titulo: titulo(d), dados, atualizado_em: new Date().toISOString() }; if (status) row.status = status;
    let id = f.dataset.id;
    if (id) { const { error } = await sb().from('projetos_pedidos').update(row).eq('id', id); if (error) throw new Error('Não consegui salvar. Entre como dono e tente de novo.'); }
    else { const { data, error } = await sb().from('projetos_pedidos').insert(row).select('id').single(); if (error) throw new Error('Não consegui salvar. Entre como dono e tente de novo.'); id = data.id; f.dataset.id = id; history.replaceState(null, '', '#/projetos/rv/' + id); }
    return id;
  }
  function faltando(d, temFoto) {
    const f = [];
    for (const [k, n] of [['proprietario', 'proprietário'], ['rua', 'rua'], ['quadra', 'quadra'], ['lote', 'lote'], ['bairro', 'bairro'], ['conf_esq', 'confrontante esquerdo'], ['conf_dir', 'confrontante direito'], ['conf_fundo', 'confrontante do fundo']]) if (!d[k]) f.push(n);
    if (!lote(d) && !(d.medidas_no_rascunho && temFoto)) f.push('medidas do lote');
    return f;
  }
  let tAtual = 0;
  function iniciar() { const f = document.getElementById('frv'); if (f) atualizar(f); }
  document.addEventListener('input', ev => { const f = ev.target.closest && ev.target.closest('#frv'); if (!f) return; clearTimeout(tAtual); tAtual = setTimeout(() => atualizar(f), 250); });
  document.addEventListener('change', async ev => {
    const inpF = ev.target.closest && ev.target.closest('[data-rvfoto]'); if (!inpF) return;
    const f = document.getElementById('frv'); const files = [...(inpF.files || [])]; inpF.value = ''; if (!files.length) return;
    try {
      const atuais = document.querySelectorAll('#rvfotos figure').length; if (atuais + files.length > 4) throw new Error('Até 4 fotos por projeto.');
      aviso('Enviando a foto…');
      const id = await salvar(f);
      for (const file of files) {
        const img = await comprimir(file);
        const { data, error } = await sb().from('projetos_fotos').insert({ pedido_id: id, img, nome: file.name.slice(0, 80) }).select('id').single();
        if (error) throw new Error('Não consegui guardar a foto.');
        document.getElementById('rvfotos').insertAdjacentHTML('beforeend', `<figure><img src="${img}" alt="Rascunho"><button type="button" data-rvdelfoto="${data.id}" aria-label="Apagar foto">×</button></figure>`);
      }
      aviso('Foto guardada.');
    } catch (e) { aviso(e.message); }
  });
  document.addEventListener('click', async ev => {
    const t = ev.target.closest && ev.target.closest('[data-rvsalvar],[data-rvpdf],[data-rvdxfpre],[data-rvenviar],[data-rvvoltar],[data-rvapagar],[data-rvdelfoto],[data-rvdxf]'); if (!t) return;
    const f = document.getElementById('frv'); if (!dono()) { location.hash = '#/entrar'; return; }
    const txt = t.textContent;
    try {
      if (t.dataset.rvdxf != null) { t.textContent = 'Baixando…'; await baixarDxfPronto(t.dataset.rvdxf); return; }
      if (t.dataset.rvdelfoto) { if (!confirm('Apagar esta foto?')) return; const { error } = await sb().from('projetos_fotos').delete().eq('id', t.dataset.rvdelfoto); if (error) throw new Error('Não consegui apagar.'); t.closest('figure').remove(); return; }
      const d = lerForm(f), o = calc(d);
      if (t.hasAttribute('data-rvsalvar')) { t.textContent = 'Salvando…'; await salvar(f); aviso('Salvo.'); }
      else if (t.hasAttribute('data-rvpdf')) { if (!o.L) throw new Error('Preencha as medidas do lote.'); t.textContent = 'Gerando PDF…'; const { D } = folha(d, o); baixar(await pdf(D, titulo(d)), nomeArq(d) + '.pdf'); salvar(f).catch(() => { }); }
      else if (t.hasAttribute('data-rvdxfpre')) { if (!o.L) throw new Error('Preencha as medidas do lote.'); const { D, esc } = folha(d, o); baixar(dxf(D, esc), nomeArq(d) + '.dxf'); aviso(`DXF em metros: a implantação está em tamanho real (folha na escala 1:${esc}).`); }
      else if (t.hasAttribute('data-rvenviar')) {
        const fl = faltando(d, document.querySelectorAll('#rvfotos figure').length > 0);
        if (fl.length) throw new Error('Falta preencher: ' + fl.join(', ') + '.');
        t.textContent = 'Enviando…'; await salvar(f, 'enviado'); aviso('Enviado. Me peça no chat: desenha o projeto de Rio Verde.'); render && render();
      }
      else if (t.hasAttribute('data-rvvoltar')) { await salvar(f, 'rascunho'); render && render(); }
      else if (t.hasAttribute('data-rvapagar')) { if (!confirm('Apagar este projeto e as fotos?')) return; const { error } = await sb().from('projetos_pedidos').delete().eq('id', f.dataset.id); if (error) throw new Error('Não consegui apagar.'); location.hash = '#/projetos/rv'; }
    } catch (e) { aviso(e.message); } finally { if (t.isConnected) t.textContent = txt; }
  });
  async function baixarDxfPronto(id) {
    const { data, error } = await sb().from('projetos_arq').select('dxf,chave,nome').eq('id', id).single(); if (error || !data?.dxf) throw new Error('DXF não encontrado.');
    const r = await fetch(data.dxf + '?t=' + Date.now()); const buf = new Uint8Array(await r.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(data.chave), c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
    baixar(new Blob([out], { type: 'application/dxf' }), (data.nome || 'PROJETO').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').toUpperCase() + '.dxf');
  }

  // rotas: #/projetos/rv e #/projetos/rv/<id|novo>
  window.__rv = { calc, folha, svg, dxf, lote, pdf, Desenho, arvore, norte, br, RV, marca, logo, situacao, ZONAS, TELHA };
  if (typeof R === 'undefined') return; // site de projetos (/projeto/) usa só o gerador
  const base = R.projetos;
  R.projetos = async (qs, a, b) => {
    if (a !== 'rv') return base(qs, a, b);
    if (!dono()) { location.hash = '#/entrar'; return ''; }
    return b ? telaForm(b) : telaLista();
  };
})();
