// Projeto completo no padrão da Prefeitura de Rio Verde, gerado no navegador, numa folha única A1
// (como os projetos aprovados): planta baixa no lote, cortes AA e BB, fachada, cobertura, 3D, esquadrias e carimbo. Entrada: dados do pedido + resultado da norma (norma.js).
(function () {
  'use strict';
  const br = (v, n = 2) => isFinite(v) ? (+v).toFixed(n).replace('.', ',') : '-';
  const s5 = v => Math.round(v * 20) / 20;
  const ABERTO = { varanda: 1, area_gourmet: 1, garagem: 1 };
  const MOLHADO = { banheiro: 1, cozinha: 1, lavanderia: 1, area_gourmet: 1 };
  const EP = 0.15, EI = 0.12, PD = 2.80, PISO = 0.15, LAJE = 0.10, IROOF = 0.15;
  const COR_PAR = '#3a3a3a';
  const up = s => String(s || '').toUpperCase();

  // ---------- modelo da casa (coordenadas da casa: x da esquerda para a direita olhando da rua, y da frente para o fundo)
  function modelo(d, r) {
    const W = s5(r.casa.largura), C = s5(r.casa.comprimento);
    const rooms = [];
    (r.comodos || []).forEach(c => {
      const lg = +c.largura || 0, cp = +c.comprimento || 0; if (lg < 0.5 || cp < 0.5) return;
      let x0 = s5(Math.max(0, Math.min(W, +c.x || 0))), y0 = s5(Math.max(0, Math.min(C, +c.y || 0)));
      let x1 = s5(Math.min(W, x0 + lg)), y1 = s5(Math.min(C, y0 + cp));
      if (x0 < 0.3) x0 = 0; if (W - x1 < 0.3) x1 = W; if (y0 < 0.3) y0 = 0; if (C - y1 < 0.3) y1 = C;
      if (x1 - x0 < 0.5 || y1 - y0 < 0.5) return;
      const nome = String(c.nome || '').replace(/<[^>]*>|[<>]/g, '').trim() || 'Cômodo';
      rooms.push({ nome, tipo: c.tipo || 'outro', x0, y0, x1, y1, jan: c.janelas || [], aberto: !!ABERTO[c.tipo] });
    });
    // grade de 10 cm: quem ocupa cada ponto (cômodo, circulação ou vazio)
    const nx = Math.max(1, Math.round(W / 0.1)), ny = Math.max(1, Math.round(C / 0.1)), gx = W / nx, gy = C / ny;
    const own = new Int16Array(nx * ny).fill(-1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * gx, y = (j + 0.5) * gy; own[j * nx + i] = rooms.findIndex(q => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1);
    }
    const circ = [];
    for (let s = 0; s < own.length; s++) {
      if (own[s] !== -1) continue;
      const fila = [s], cel = []; own[s] = -3;
      while (fila.length) { const c = fila.pop(); cel.push(c); const i = c % nx, j = (c / nx) | 0; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && b >= 0 && a < nx && b < ny && own[b * nx + a] === -1) { own[b * nx + a] = -3; fila.push(b * nx + a); } }
      const area = cel.length * gx * gy;
      if (area >= 1.0) {
        const id = 1000 + circ.length; let sx = 0, sy = 0; cel.forEach(c => { sx += c % nx; sy += (c / nx) | 0; });
        sx /= cel.length; sy /= cel.length; let best = cel[0], bd = 1e9;
        cel.forEach(c => { const dd = (c % nx - sx) ** 2 + (((c / nx) | 0) - sy) ** 2; if (dd < bd) { bd = dd; best = c; } });
        cel.forEach(c => own[c] = id);
        // corredor comprido (faixa estreita) continua sendo circulação, mesmo passando de 12 m²
        let i0 = nx, i1 = 0, j0 = ny, j1 = 0; cel.forEach(c => { const i = c % nx, j = (c / nx) | 0; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); });
        const bw = (i1 - i0 + 1) * gx, bh = (j1 - j0 + 1) * gy, faixa = Math.min(bw, bh) <= 1.6 || area <= 1.6 * Math.max(bw, bh) + 4;
        circ.push({ id, area, cx: (best % nx + 0.5) * gx, cy: (((best / nx) | 0) + 0.5) * gy, nome: area > 12 && !faixa ? 'Área livre' : 'Circulação', faixa });
      } else cel.forEach(c => own[c] = -2);
    }
    const quem = (x, y) => { if (x < 0 || y < 0 || x > W || y > C) return 'o'; const i = Math.min(nx - 1, Math.max(0, Math.floor(x / gx))), j = Math.min(ny - 1, Math.max(0, Math.floor(y / gy))), v = own[j * nx + i]; return v >= 1000 ? 'c' + v : v >= 0 ? 'r' + v : 'v'; };
    const fora = e => e.o === 'h' ? (e.at <= 0.001 || e.at >= C - 0.001) : (e.at <= 0.001 || e.at >= W - 0.001);
    const bordas = q => [{ o: 'h', at: q.y0, a: q.x0, b: q.x1, s: 1, p: 'frente' }, { o: 'h', at: q.y1, a: q.x0, b: q.x1, s: -1, p: 'fundo' }, { o: 'v', at: q.x0, a: q.y0, b: q.y1, s: 1, p: 'esquerda' }, { o: 'v', at: q.x1, a: q.y0, b: q.y1, s: -1, p: 'direita' }];
    const trechos = e => { // vizinho do outro lado da parede, em trechos
      const out = []; for (let t = e.a + 0.05; t < e.b - 0.01; t += 0.1) {
        const k = e.o === 'h' ? quem(t, e.at - e.s * 0.2) : quem(e.at - e.s * 0.2, t);
        const u = out[out.length - 1]; if (u && u.k === k) u.b = t + 0.05; else out.push({ k, a: t - 0.05, b: t + 0.05 });
      }
      return out;
    };
    const ops = [], avisos = [];
    const mesmaLinha = (o, e) => o.o === e.o && Math.abs(o.at - e.at) < 0.03;
    const livre = (e, a, w) => !ops.some(o => mesmaLinha(o, e) && a < o.a + o.w + 0.1 && a + w > o.a - 0.1);
    const lugar = (e, ta, tb, w, modo) => {
      const ini = ta + 0.1, fim = tb - 0.1 - w; if (fim < ini - 1e-6) return null;
      const cand = []; for (let a = ini; a <= fim + 1e-6; a += 0.05) cand.push(s5(a));
      if (modo === 'meio') { const m = (ini + fim) / 2; cand.sort((p, q) => Math.abs(p - m) - Math.abs(q - m)); }
      return cand.find(a => livre(e, a, w)) ?? null;
    };
    const ligados = new Set();
    const porta = (i, e, tr, w, vao) => { const a = lugar(e, tr.a, tr.b, w, 'ini'); if (a == null) return false; ops.push({ o: e.o, at: e.at, a, w, t: vao ? 'V' : 'P', ri: i, s: e.s, nb: tr.k, fora: fora(e) }); ligados.add('r' + i); if (tr.k[0] === 'r' || tr.k[0] === 'c') ligados.add(tr.k); return true; };
    // porta de entrada
    const ordemEnt = [i => rooms[i].tipo === 'sala', i => !MOLHADO[rooms[i].tipo] && !/quarto|suite/.test(rooms[i].tipo), () => true];
    let ent = -1;
    for (const f of ordemEnt) { ent = rooms.findIndex((q, i) => !q.aberto && q.y0 === 0 && f(i)); if (ent >= 0) break; }
    if (ent >= 0) {
      const e = bordas(rooms[ent])[0], tr = trechos(e).filter(t => t.k === 'o').sort((p, q) => (q.b - q.a) - (p.b - p.a))[0];
      if (!(tr && porta(ent, e, tr, 0.9))) ent = -1; else ops[ops.length - 1].ent = 1;
    }
    if (ent < 0) avisos.push('Porta de entrada: o engenheiro define o lugar.');
    // portas internas
    const tipoDe = k => k[0] === 'r' ? rooms[+k.slice(1)].tipo : k[0] === 'c' ? 'circ' : k === 'o' ? 'fora' : 'vazio';
    const nota = (q, k) => {
      const t = tipoDe(k);
      if (q.tipo === 'banheiro' && t === 'suite') return 0;
      return { circ: 0, circulacao: 0, sala: 1, cozinha: 2, varanda: 3, area_gourmet: 3, garagem: 5, escritorio: 4, despensa: 6, lavanderia: 4, outro: 4, quarto: 7, suite: 7, banheiro: 9, fora: 8 }[t] ?? 9;
    };
    const ordem = rooms.map((q, i) => i).filter(i => !rooms[i].aberto).sort((a, b) => ({ sala: 0, cozinha: 1 }[rooms[a].tipo] ?? 5) - ({ sala: 0, cozinha: 1 }[rooms[b].tipo] ?? 5));
    for (const i of ordem) {
      const q = rooms[i]; if (i === ent) continue;
      const w = q.tipo === 'banheiro' ? 0.7 : 0.8;
      const ja = ops.some(o => o.t !== 'J' && (o.ri === i || o.nb === 'r' + i));
      if (ja && q.tipo !== 'sala') continue;
      const cands = [];
      bordas(q).forEach(e => trechos(e).forEach(tr => { if (tr.k !== 'v' && tr.b - tr.a >= w + 0.2) cands.push({ e, tr, n: nota(q, tr.k), len: tr.b - tr.a }); }));
      cands.sort((p, s) => p.n - s.n || s.len - p.len);
      if (q.tipo === 'sala') { if (!ja && cands[0]) porta(i, cands[0].e, cands[0].tr, 0.9); continue; }
      const c = cands.find(c => c.n < 9); if (!c) { avisos.push(`Porta ${q.tipo === 'banheiro' ? 'do' : 'de'} ${q.nome}: o engenheiro define o lugar.`); continue; }
      const vao = q.tipo === 'cozinha' && tipoDe(c.tr.k) === 'sala' && c.len >= 1.4;
      porta(i, c.e, c.tr, vao ? Math.min(1.5, s5(c.len - 0.3)) : w, vao);
    }
    // circulação ligada à sala (ou à cozinha) por um vão
    for (const ci of circ) {
      const k = 'c' + ci.id; if (ops.some(o => o.nb === k && rooms[o.ri] && /sala|cozinha/.test(rooms[o.ri].tipo))) continue;
      for (const tipo of ['sala', 'cozinha']) {
        let feito = false;
        rooms.forEach((q, i) => { if (feito || q.tipo !== tipo) return; bordas(q).forEach(e => { if (feito) return; const tr = trechos(e).filter(t => t.k === k && t.b - t.a >= 1.1).sort((p, s) => (s.b - s.a) - (p.b - p.a))[0]; if (tr) feito = porta(i, e, tr, Math.min(1.0, s5(tr.b - tr.a - 0.3)), true); }); });
        if (feito) break;
      }
    }
    // janelas
    rooms.forEach((q, i) => {
      for (const j of q.jan) {
        const e = bordas(q).find(b => b.p === j.parede); if (!e) continue;
        if (!fora(e)) { avisos.push(`Janela ${q.tipo === 'banheiro' ? 'do' : 'da'} ${q.nome}: o engenheiro confere a ventilação.`); continue; }
        if (r.est && j.parede === (r.ladoJanela === 'dir' ? 'esquerda' : 'direita')) { avisos.push(`Janela ${q.tipo === 'banheiro' ? 'do' : 'da'} ${q.nome} ficaria na parede da divisa: o engenheiro confere a ventilação.`); continue; }
        const molh = q.tipo === 'banheiro', h = molh ? 0.6 : 1.2, pe = molh ? 1.6 : 1.0;
        let w = Math.min(s5(+j.largura || 1), s5(e.b - e.a - 0.3)), a = null;
        while (w >= 0.4 && (a = lugar(e, e.a, e.b, w, 'meio')) == null) w = s5(w - 0.1);
        if (a == null) { avisos.push(`Janela ${molh ? 'do' : 'da'} ${q.nome}: o engenheiro confere o lugar.`); continue; }
        ops.push({ o: e.o, at: e.at, a, w, t: 'J', h, pe, ri: i, s: e.s, fora: true });
      }
    });
    // códigos das esquadrias
    const grupos = new Map();
    ops.filter(o => o.t !== 'V').forEach(o => {
      const tipo = o.t === 'J' ? (o.h < 1 ? 'Janela basculante (vidro)' : 'Janela de correr (vidro)') : o.ent ? 'Porta de abrir (entrada)' : 'Porta de abrir (madeira)';
      const h = o.t === 'J' ? o.h : 2.1, pe = o.t === 'J' ? o.pe : 0, key = [o.t, tipo, o.w, h, pe].join('|');
      if (!grupos.has(key)) grupos.set(key, { t: o.t, tipo, w: o.w, h, pe, n: 0 });
      const g = grupos.get(key); g.n++; o.g = g;
    });
    const gl = [...grupos.values()].sort((a, b) => a.t.localeCompare(b.t) || b.w - a.w);
    let nj = 0, np = 0; gl.forEach(g => g.cod = g.t === 'J' ? 'J' + String(++nj).padStart(2, '0') : 'P' + String(++np).padStart(2, '0'));
    // paredes
    const linhas = { h: new Map(), v: new Map() };
    const somaLinha = (o, at, a, b) => { const m = linhas[o], k = s5(at).toFixed(2); if (!m.has(k)) m.set(k, []); m.get(k).push([a, b]); };
    rooms.forEach(q => { if (q.aberto) return; bordas(q).forEach(e => { if (!fora(e)) somaLinha(e.o, e.at, e.a, e.b); }); });
    const internas = [];
    for (const o of ['h', 'v']) for (const [k, iv] of linhas[o]) {
      iv.sort((p, q) => p[0] - q[0]); const m = [];
      iv.forEach(([a, b]) => { const u = m[m.length - 1]; if (u && a <= u[1] + 0.05) u[1] = Math.max(u[1], b); else m.push([a, b]); });
      m.forEach(([a, b]) => internas.push({ o, at: +k, a, b, fora: false }));
    }
    const externas = [{ o: 'h', at: 0, a: 0, b: W }, { o: 'h', at: C, a: 0, b: W }, { o: 'v', at: 0, a: 0, b: C }, { o: 'v', at: W, a: 0, b: C }].map(e => ({ ...e, fora: true }));
    // trechos abertos (varanda, garagem) nas paredes de fora: sem parede, com pilares
    const abertos = [];
    rooms.forEach(q => { if (!q.aberto) return; bordas(q).forEach(e => { if (fora(e)) abertos.push({ o: e.o, at: e.at, a: e.a, b: e.b }); }); });
    const menos = (iv, cortes) => { let r = [iv]; cortes.forEach(([a, b]) => { r = r.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 0.01)); }); return r; };
    const paredes = [];
    for (const e of externas.concat(internas)) {
      const cortes = ops.filter(o => mesmaLinha(o, e)).map(o => [o.a, o.a + o.w]).concat(e.fora ? abertos.filter(x => mesmaLinha(x, e)).map(x => [x.a, x.b]) : []);
      menos([e.a, e.b], cortes).forEach(([a, b]) => paredes.push({ o: e.o, at: e.at, a, b, fora: e.fora }));
    }
    const faixa = e => e.fora ? (e.at <= 0.001 ? [0, EP] : [e.at - EP, e.at]) : [e.at - EI / 2, e.at + EI / 2];
    // ambientes para o quadro
    const amb = rooms.map(q => [q.nome, br((q.x1 - q.x0) * (q.y1 - q.y0)) + ' m²']);
    circ.forEach(c => { amb.push([c.nome, br(c.area) + ' m²']); if (c.area > 12 && !c.faixa) avisos.push(`Sobrou um espaço de ${br(c.area)} m² sem cômodo no desenho: o engenheiro confere com você.`); });
    // telhado (fibrocimento 15% embutido na platibanda)
    const L1 = PISO + PD + LAJE, z0 = L1 + 0.20;
    let tel;
    if (W <= 4.2) { const baixo = r.ladoJanela === 'dir' ? 'dir' : 'esq'; tel = { tipo: 'uma', baixo, z: (x) => z0 + IROOF * (baixo === 'esq' ? x : W - x), alto: z0 + IROOF * W }; }
    else if (C >= W) tel = { tipo: 'duas-y', z: x => z0 + IROOF * (W / 2 - Math.abs(x - W / 2)), alto: z0 + IROOF * W / 2 };
    else tel = { tipo: 'duas-x', z: (x, y) => z0 + IROOF * (C / 2 - Math.abs(y - C / 2)), alto: z0 + IROOF * C / 2 };
    const zr = (x, y) => tel.tipo === 'duas-x' ? tel.z(x, y) : tel.z(x);
    const Hp = Math.ceil((Math.max(tel.alto + 0.15, L1 + 0.6)) * 20) / 20;
    return { W, C, rooms, circ, ops, gl, paredes, abertos, faixa, quem, amb, avisos, tel, zr, Hp, L1, internas, fora };
  }

  // ---------- peças de desenho
  function titulo(D, x, y, n, t, esc) {
    D.C(x + 6, y, 6, { w: 0.35 }); D.T(x + 6, y - 1.3, String(n), 3.5, { al: 'c', b: 1 });
    D.T(x + 15, y + 0.6, t, 3.8, { b: 1 }); D.L(x + 15, y - 1.2, x + 15 + t.length * 3.1, y - 1.2, { w: 0.35 });
    if (esc) D.T(x + 15, y - 5.6, esc, 2.6);
  }
  function nivel(D, x, y, txt, lado = 1) {
    D.P([[x, y], [x - 1.5, y + 2.2], [x + 1.5, y + 2.2]], { w: 0.2, fill: '#111111' }); D.L(x - 4, y, x + 4, y, { w: 0.18 });
    D.T(x + 3 * lado, y + 1.1, txt, 2, { al: lado > 0 ? 'l' : 'r' });
  }
  function carimbo(D, d, conteudo, folha, escala) {
    const x = 646, w = 185; let y = 10;
    const cx = (h, tit, linhas, o = {}) => { D.R(x, y, w, h, { w: 0.35, ly: 'CARIMBO' }); if (tit) D.T(x + 2, y + h - 3.6, tit, 2, { cor: '#555555' }); (linhas || []).forEach((t, i) => D.T(o.c ? x + w / 2 : x + 2, y + h - 8.5 - i * (o.lh || 4.6), t, o.h || 2.8, { b: o.b, al: o.c ? 'c' : 'l' })); y += h; };
    D.R(x, y, w, 56, { w: 0.35, ly: 'CARIMBO' }); D.T(x + 2, y + 52.4, 'APROVAÇÃO DA PREFEITURA', 2, { cor: '#555555' }); y += 56;
    const hoje = new Date(), dt = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
    D.R(x, y, w, 14, { w: 0.35, ly: 'CARIMBO' });
    [[0, 'ESCALA', escala], [46, 'DATA', dt], [92, 'FOLHA', folha], [138, 'FORMATO', 'A1']].forEach(([dx, a, b]) => { if (dx) D.L(x + dx, y, x + dx, y + 14, { w: 0.18, ly: 'CARIMBO' }); D.T(x + dx + 2, y + 10, a, 2, { cor: '#555555' }); D.T(x + dx + 2, y + 3.5, b, 3, { b: 1 }); });
    y += 14;
    cx(16, 'PROPRIETÁRIO', ['', '______________________________  (assinatura)'], { h: 2.4 });
    const resp = d.resp || {};
    cx(30, 'RESPONSÁVEL TÉCNICO', [up(resp.nome), resp.reg || 'CREA:', 'ART nº:', '______________________________  (assinatura)'], { h: 2.4 });
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd. ' + d.quadra : '', d.lote ? 'Lt. ' + d.lote : ''].filter(Boolean).join(', ');
    cx(20, 'ENDEREÇO', [up(end).slice(0, 70), up([d.bairro, 'RIO VERDE - GO'].filter(Boolean).join(' - '))]);
    cx(20, 'PROPRIETÁRIO(S)', [up(d.proprietario), d.cpf ? 'CPF: ' + d.cpf : 'CPF:']);
    cx(16, 'OBRA', ['RESIDÊNCIA UNIFAMILIAR TÉRREA'], { b: 1 });
    window.__rv.marca(D, x, y, w, 22, conteudo); y += 22;
    return y; // topo do carimbo
  }
  function moldura(D) { D.R(0, 0, 841, 594, { w: 0.1, ly: 'MOLDURA', cor: '#bbbbbb' }); D.R(25, 10, 806, 574, { w: 0.7, ly: 'MOLDURA' }); D.L(646, 10, 646, 584, { w: 0.5, ly: 'MOLDURA' }); }

  // ---------- folha 02: planta baixa, cobertura, esquadrias
  function planta(D, M, ox, oy, k, corteA, corteB) {
    const X = x => ox + x * k, Y = y => oy + y * k, R = (x0, y0, x1, y1) => [[X(x0), Y(y0)], [X(x1), Y(y0)], [X(x1), Y(y1)], [X(x0), Y(y1)]];
    const { W, C } = M;
    // piso das áreas molhadas
    M.rooms.forEach(q => { if (MOLHADO[q.tipo] && !q.aberto) { const p = R(q.x0 + 0.06, q.y0 + 0.06, q.x1 - 0.06, q.y1 - 0.06); D.hach(p, 0, 0.3 * k, { ly: 'PISO', cor: '#c4c4c4', w: 0.1 }); D.hach(p, Math.PI / 2, 0.3 * k, { ly: 'PISO', cor: '#c4c4c4', w: 0.1 }); } });
    // áreas abertas: contorno tracejado e pilares
    M.abertos.forEach(e => { const p = e.o === 'h' ? [X(e.a), Y(e.at), X(e.b), Y(e.at)] : [X(e.at), Y(e.a), X(e.at), Y(e.b)]; D.L(...p, { w: 0.2, dash: [2, 1], ly: 'PAREDE' }); });
    M.rooms.forEach(q => { if (!q.aberto) return; [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]].forEach(([x, y]) => { const a = Math.min(Math.max(x, 0.075), W - 0.075), b = Math.min(Math.max(y, 0.075), C - 0.075); D.P(R(a - 0.075, b - 0.075, a + 0.075, b + 0.075), { w: 0.3, fill: COR_PAR, ly: 'PAREDE' }); }); });
    // paredes
    M.paredes.forEach(e => { const [b0, b1] = M.faixa(e); const p = e.o === 'h' ? R(e.a, b0, e.b, b1) : R(b0, e.a, b1, e.b); D.P(p, { w: 0.35, fill: COR_PAR, ly: 'PAREDE' }); });
    // esquadrias
    M.ops.forEach(o => {
      const [b0, b1] = M.faixa(o), h = o.o === 'h', P = (t, b) => h ? [X(t), Y(b)] : [X(b), Y(t)];
      const L = (t0, b0_, t1, b1_, op) => { const p = P(t0, b0_), q = P(t1, b1_); D.L(p[0], p[1], q[0], q[1], op); };
      L(o.a, b0, o.a, b1, { w: 0.3, ly: 'ESQUADRIA' }); L(o.a + o.w, b0, o.a + o.w, b1, { w: 0.3, ly: 'ESQUADRIA' });
      if (o.t === 'J') { L(o.a, b0, o.a + o.w, b0, { w: 0.18, ly: 'ESQUADRIA' }); L(o.a, b1, o.a + o.w, b1, { w: 0.18, ly: 'ESQUADRIA' }); const m = (b0 + b1) / 2; L(o.a, m - 0.015, o.a + o.w, m - 0.015, { w: 0.13, ly: 'ESQUADRIA' }); L(o.a, m + 0.015, o.a + o.w, m + 0.015, { w: 0.13, ly: 'ESQUADRIA' }); }
      else if (o.t === 'V') { L(o.a, b0, o.a + o.w, b0, { w: 0.13, dash: [1.2, 0.8], ly: 'ESQUADRIA' }); L(o.a, b1, o.a + o.w, b1, { w: 0.13, dash: [1.2, 0.8], ly: 'ESQUADRIA' }); }
      else { // porta abrindo para dentro do cômodo
        const f = o.s > 0 ? b1 : b0, sg = o.s, pts = [];
        L(o.a, f, o.a, f + sg * o.w, { w: 0.35, ly: 'ESQUADRIA' });
        for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(P(o.a + Math.sin(a) * o.w, f + sg * Math.cos(a) * o.w)); }
        D.P(pts, { c: false, w: 0.13, ly: 'ESQUADRIA' });
      }
      if (o.g) { // código ao lado
        const dist = o.fora ? (o.at <= 0.001 ? -0.45 : 0.45) : sg2(o) * 0.35, b = o.fora ? (o.at <= 0.001 ? 0 : o.at) + dist : o.at + dist;
        const p = P(o.a + o.w / 2, b); D.T(p[0], p[1] - 0.8, o.g.cod, 1.9, { al: 'c', b: 1, ly: 'ESQUADRIA', r: h ? 0 : 90 });
      }
    });
    function sg2(o) { return o.s > 0 ? 1 : -1; }
    // nomes, áreas e níveis
    M.rooms.forEach(q => {
      const cx = X((q.x0 + q.x1) / 2), cy = Y((q.y0 + q.y1) / 2), lw = (q.x1 - q.x0) * k, A = (q.x1 - q.x0) * (q.y1 - q.y0);
      const hN = Math.max(1.4, Math.min(2.6, lw / Math.max(6, q.nome.length) * 0.95));
      const nv = q.aberto ? '+0,10' : MOLHADO[q.tipo] ? '+0,13' : '+0,15';
      D.T(cx, cy + 2.2, up(q.nome), hN, { al: 'c', b: 1 }); D.T(cx, cy - 1.4, `A = ${br(A)} m²`, Math.min(2, hN), { al: 'c' });
      D.T(cx, cy - 4.8, `NÍV. ${nv}`, 1.7, { al: 'c', cor: '#555555' });
    });
    M.circ.forEach(c => { if (c.area < 1.5) return; const cx = X(c.cx), cy = Y(c.cy); D.T(cx, cy + 0.6, up(c.nome), 1.8, { al: 'c', b: 1 }); D.T(cx, cy - 2.4, `${br(c.area)} m²`, 1.6, { al: 'c' }); });
    // cotas: corrente + total, na frente e na esquerda
    const xs = [...new Set([0, W].concat(M.rooms.flatMap(q => [q.x0, q.x1])).map(v => s5(v)))].sort((a, b) => a - b);
    const ys = [...new Set([0, C].concat(M.rooms.flatMap(q => [q.y0, q.y1])).map(v => s5(v)))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) if (xs[i + 1] - xs[i] >= 0.3) D.cota(X(xs[i]), Y(0), X(xs[i + 1]), Y(0), -9, br(xs[i + 1] - xs[i]), { h: 1.9 });
    D.cota(X(0), Y(0), X(W), Y(0), -17, br(W));
    for (let i = 0; i + 1 < ys.length; i++) if (ys[i + 1] - ys[i] >= 0.3) D.cota(X(0), Y(ys[i + 1]), X(0), Y(ys[i]), -9, br(ys[i + 1] - ys[i]), { h: 1.9 });
    D.cota(X(0), Y(C), X(0), Y(0), -17, br(C));
    // marcação dos cortes
    const marca = (x1, y1, x2, y2, l, dx, dy) => {
      D.L(x1, y1, x2, y2, { w: 0.25, dash: [6, 1.2, 1, 1.2], ly: 'CORTE', cor: '#c0392b' });
      for (const [x, y] of [[x1, y1], [x2, y2]]) { D.C(x, y, 3.2, { w: 0.3, fill: '#ffffff', ly: 'CORTE' }); D.T(x, y - 1.1, l, 2.6, { al: 'c', b: 1, ly: 'CORTE' }); D.P([[x + dx * 3.2 - dy * 2, y + dy * 3.2 + dx * 2], [x + dx * 7, y + dy * 7], [x + dx * 3.2 + dy * 2, y + dy * 3.2 - dx * 2]], { w: 0.2, fill: '#111111', ly: 'CORTE' }); }
    };
    marca(X(corteA), Y(-1.6), X(corteA), Y(C + 1.6), 'A', 1, 0);
    marca(X(-1.6) - 10, Y(corteB), X(W + 1.6), Y(corteB), 'B', 0, 1);
    // fachada
    D.P([[X(W / 2) - 2.5, Y(0) - 25], [X(W / 2) + 2.5, Y(0) - 25], [X(W / 2), Y(0) - 21]], { w: 0.2, fill: '#111111' }); D.T(X(W / 2), Y(0) - 29.5, 'FACHADA FRONTAL', 2, { al: 'c', b: 1 });
  }
  function cobertura(D, M, ox, oy, k) {
    const X = x => ox + x * k, Y = y => oy + y * k, { W, C, tel } = M;
    D.P([[X(0), Y(0)], [X(W), Y(0)], [X(W), Y(C)], [X(0), Y(C)]], { w: 0.5, ly: 'COBERTURA' });
    D.P([[X(EP), Y(EP)], [X(W - EP), Y(EP)], [X(W - EP), Y(C - EP)], [X(EP), Y(C - EP)]], { w: 0.25, ly: 'COBERTURA' });
    const seta = (x1, y1, x2, y2, txt) => { D.L(x1, y1, x2, y2, { w: 0.25 }); const a = Math.atan2(y2 - y1, x2 - x1); D.P([[x2, y2], [x2 - Math.cos(a - 0.4) * 2.4, y2 - Math.sin(a - 0.4) * 2.4], [x2 - Math.cos(a + 0.4) * 2.4, y2 - Math.sin(a + 0.4) * 2.4]], { w: 0.2, fill: '#111111' }); D.T((x1 + x2) / 2, (y1 + y2) / 2 + 1.5, txt, 1.8, { al: 'c', r: Math.abs(a) > 1 && Math.abs(a) < 2.2 ? 90 : 0 }); };
    const calha = (x1, y1, x2, y2) => D.L(x1, y1, x2, y2, { w: 0.3, dash: [2, 1], ly: 'COBERTURA', cor: '#1f5fa8' });
    if (tel.tipo === 'uma') {
      const xb = tel.baixo === 'esq' ? EP + 0.15 : W - EP - 0.15, xa = tel.baixo === 'esq' ? W - EP - 0.3 : EP + 0.3;
      calha(X(xb), Y(EP), X(xb), Y(C - EP)); seta(X(xa), Y(C / 2), X(xb), Y(C / 2), 'i = 15%');
    } else if (tel.tipo === 'duas-y') {
      D.L(X(W / 2), Y(EP), X(W / 2), Y(C - EP), { w: 0.35, ly: 'COBERTURA' });
      calha(X(EP + 0.15), Y(EP), X(EP + 0.15), Y(C - EP)); calha(X(W - EP - 0.15), Y(EP), X(W - EP - 0.15), Y(C - EP));
      seta(X(W / 2 - 0.2), Y(C * 0.62), X(EP + 0.35), Y(C * 0.62), 'i = 15%'); seta(X(W / 2 + 0.2), Y(C * 0.62), X(W - EP - 0.35), Y(C * 0.62), 'i = 15%');
    } else {
      D.L(X(EP), Y(C / 2), X(W - EP), Y(C / 2), { w: 0.35, ly: 'COBERTURA' });
      calha(X(EP), Y(EP + 0.15), X(W - EP), Y(EP + 0.15)); calha(X(EP), Y(C - EP - 0.15), X(W - EP), Y(C - EP - 0.15));
      seta(X(W * 0.62), Y(C / 2 - 0.2), X(W * 0.62), Y(EP + 0.35), 'i = 15%'); seta(X(W * 0.62), Y(C / 2 + 0.2), X(W * 0.62), Y(C - EP - 0.35), 'i = 15%');
    }
    // caixa d'água sobre o banheiro
    const b = M.rooms.find(q => q.tipo === 'banheiro') || M.rooms.find(q => MOLHADO[q.tipo]);
    if (b) { const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, s = 0.6; D.P([[X(cx - s), Y(cy - s)], [X(cx + s), Y(cy - s)], [X(cx + s), Y(cy + s)], [X(cx - s), Y(cy + s)]], { w: 0.25, dash: [1.5, 1], ly: 'COBERTURA' }); D.C(X(cx), Y(cy), 0.5 * k, { w: 0.18, ly: 'COBERTURA' }); D.T(X(cx), Y(cy - s) - 3.5, "CX. D'ÁGUA 1.000 L", 1.7, { al: 'c', b: 1 }); }
    D.T(X(W / 2), Y(C) + 3, 'TELHA FIBROCIMENTO 6 mm', 1.8, { al: 'c', b: 1 }); D.T(X(W / 2), Y(C) + 7.2, 'EMBUTIDA NA PLATIBANDA', 1.7, { al: 'c' });
  }
  const escolhe = (lst, ok) => lst.find(ok) || lst[lst.length - 1];
  function folha2(d, M) {
    const D = new (window.__rv.Desenho)(); moldura(D);
    const { W, C } = M;
    const esc = escolhe([50, 75, 100, 125], s => W * 1000 / s + 55 <= 400 && C * 1000 / s + 70 <= 550), k = 1000 / esc;
    const esc2 = escolhe([75, 100, 125, 150, 200, 250], s => W * 1000 / s + 30 <= 170 && C * 1000 / s + 50 <= 330), k2 = 1000 / esc2;
    const ox = 35 + 40 + (400 - 55 - W * k) / 2, oy = 22 + 50 + (550 - 70 - C * k) / 2;
    // posição dos cortes: longe das paredes internas
    // posição dos cortes: longe das paredes de dentro e, se der, passando por uma janela de fora
    const longe = (alvo, max, o, oj) => { let best = alvo, bd = -1; for (let t = max * 0.25; t <= max * 0.75; t += 0.05) { const dm = Math.min(0.6, ...M.internas.filter(e => e.o === o).map(e => Math.abs(e.at - t)).concat([9])) + (M.ops.some(p => p.o === oj && p.fora && p.t === 'J' && t > p.a + 0.1 && t < p.a + p.w - 0.1) ? 0.5 : 0); if (dm > bd + 0.05 || (Math.abs(dm - bd) <= 0.05 && Math.abs(t - alvo) < Math.abs(best - alvo))) { bd = dm; best = t; } } return s5(best); };
    M.xa = longe(W / 2, W, 'v', 'h'); M.yb = longe(C * 0.45, C, 'h', 'v');
    planta(D, M, ox, oy, k, M.xa, M.yb);
    titulo(D, 45, 32, 2, 'PLANTA BAIXA', `ESCALA 1:${esc}   ·   ÁREA CONSTRUÍDA: ${br(W * C)} m²`);
    const cx0 = 455, cw = 175, cox = cx0 + (cw - W * k2) / 2, coy = 230 + (330 - 50 - C * k2) / 2 + 10;
    cobertura(D, M, cox, coy, k2);
    titulo(D, cx0, 222, 3, 'PLANTA DE COBERTURA', `ESCALA 1:${esc2}`);
    // coluna da direita: esquadrias, legenda e carimbo
    const topo = carimbo(D, d, 'PLANTA BAIXA, COBERTURA E ESQUADRIAS', '02/03', `1:${esc} e 1:${esc2}`);
    let y = 584;
    const rows = [['Cód.', 'Tipo', 'L x A (m)', 'Peitoril', 'Qt.']].concat(M.gl.map(g => [g.cod, g.tipo, `${br(g.w)} x ${br(g.h)}`, g.t === 'J' ? br(g.pe) : '-', String(g.n)]));
    y = D.tabela(646, y, [16, 82, 38, 26, 23], rows.slice(0, 18), { titulo: 'QUADRO DE ESQUADRIAS', rh: 5, h: 2.1 });
    y -= 4;
    const leg = [['LEGENDA'], ['Parede externa: tijolo cerâmico 15 cm'], ['Parede interna: tijolo cerâmico 12 cm'], ['Piso cerâmico nas áreas molhadas'], ['Áreas molhadas 2 cm abaixo do piso'], ['Linha vermelha: posição dos cortes'], ['Medidas em metros']];
    y = D.tabela(646, y, [185], leg, { rh: 5, h: 2.1 });
    if (M.avisos.length && y - 10 > topo + 6) { y -= 4; D.tabela(646, y, [185], [['O ENGENHEIRO CONFERE']].concat(M.avisos.slice(0, Math.floor((y - topo - 12) / 5)).map(a => [a.length > 92 ? a.slice(0, 90) + '…' : a])), { rh: 5, h: 1.9 }); }
    D.T(455, 200, 'Pé-direito: 2,80 m', 2.4, { b: 1 }); D.T(455, 195, 'Laje pré-moldada 10 cm · forro de gesso opcional', 2.1);
    return { D, esc };
  }

  // ---------- folha 03: cortes, fachada e perspectiva
  function corte(D, M, eixo, ox, oy, k) {
    const { W, C, Hp, L1 } = M, len = eixo === 'A' ? C : W, pos = eixo === 'A' ? M.xa : M.yb;
    const U = u => ox + u * k, Z = z => oy + z * k, R = (u0, z0, u1, z1) => [[U(u0), Z(z0)], [U(u1), Z(z0)], [U(u1), Z(z1)], [U(u0), Z(z1)]];
    const o = eixo === 'A' ? 'h' : 'v';
    // linhas de parede que o corte atravessa (antes de tirar portas e janelas)
    const ext = [0, eixo === 'A' ? C : W].filter(at => !M.abertos.some(x => x.o === o && Math.abs(x.at - at) < 0.03 && x.a <= pos && x.b >= pos)).map(at => ({ o, at, fora: true }));
    const cruza = ext.concat(M.internas.filter(e => e.o === o && e.a <= pos + 1e-6 && e.b >= pos - 1e-6 && !ext.some(x => Math.abs(x.at - e.at) < 0.03)));
    const furos = M.ops.filter(p => p.o === o && p.a <= pos && p.a + p.w >= pos);
    // terreno
    D.L(U(-1.8), Z(0), U(len + 1.8), Z(0), { w: 0.5, ly: 'TERRENO' });
    for (let u = -1.7; u < len + 1.8; u += 0.35) D.L(U(u), Z(0), U(u - 0.2), Z(-0.2), { w: 0.13, ly: 'TERRENO', cor: '#777777' });
    // contrapiso
    const cp = R(0, 0.02, len, PISO); D.P(cp, { w: 0.25, ly: 'CORTE', fill: '#e6e6e6' }); D.hach(cp, Math.PI / 4, 1.4, { ly: 'HACH', cor: '#999999' });
    // laje
    D.P(R(EP, L1 - LAJE, len - EP, L1), { w: 0.3, ly: 'CORTE', fill: '#6b6b6b' });
    // paredes cortadas
    const linhasCort = [...new Map(cruza.map(e => [e.at.toFixed(2), e])).values()];
    linhasCort.forEach(e => {
      const [b0, b1] = M.faixa(e), topo = e.fora ? Hp : L1 - LAJE, fur = furos.filter(p => Math.abs(p.at - e.at) < 0.03);
      D.P(R(b0 - 0.03, -0.45, b1 + 0.03, 0.02), { w: 0.25, ly: 'CORTE', fill: '#9e9e9e' });
      let cortes = fur.map(p => p.t === 'J' ? [PISO + p.pe, PISO + p.pe + p.h] : [PISO, PISO + 2.1]);
      let seg = [[e.fora ? 0.02 : PISO, topo]]; cortes.forEach(([a, b]) => { seg = seg.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 0.01)); });
      seg.forEach(([z0, z1]) => D.P(R(b0, z0, b1, z1), { w: 0.35, ly: 'CORTE', fill: COR_PAR }));
      fur.forEach(p => { const [z0, z1] = p.t === 'J' ? [PISO + p.pe, PISO + p.pe + p.h] : [PISO, PISO + 2.1]; D.P(R(b0, z0, b1, z1), { w: 0.18, ly: 'ESQUADRIA' }); if (p.t === 'J') D.L(U((b0 + b1) / 2), Z(z0), U((b0 + b1) / 2), Z(z1), { w: 0.13, ly: 'ESQUADRIA' }); });
      if (e.fora) D.P(R(b0 - 0.03, Hp - 0.04, b1 + 0.03, Hp), { w: 0.2, ly: 'CORTE', fill: '#bdbdbd' }); // rufo
    });
    // telhado
    const zt = u => eixo === 'A' ? M.zr(pos, u) : M.zr(u, pos), pts = [];
    for (let u = EP + 0.05; u <= len - EP - 0.05 + 1e-6; u += Math.max(0.1, (len - 2 * EP) / 40)) pts.push([U(u), Z(zt(u))]);
    D.P(pts, { c: false, w: 0.5, ly: 'TELHADO' }); D.P(pts.map(([x, y]) => [x, y + 0.06 * k]), { c: false, w: 0.18, ly: 'TELHADO' });
    for (let u = EP + 0.6; u < len - EP - 0.3; u += 1.2) D.L(U(u), Z(L1), U(u), Z(zt(u)), { w: 0.13, ly: 'TELHADO', cor: '#666666' });
    // nomes dos cômodos cortados
    const cortU = [0].concat(linhasCort.map(e => e.at)).concat([len]).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cortU.length; i++) {
      const um = (cortU[i] + cortU[i + 1]) / 2; if (cortU[i + 1] - cortU[i] < 0.6) continue;
      const kq = eixo === 'A' ? M.quem(pos, um) : M.quem(um, pos);
      const nm = kq[0] === 'r' ? M.rooms[+kq.slice(1)].nome : kq[0] === 'c' ? (M.circ.find(c => 'c' + c.id === kq) || {}).nome || '' : '';
      if (nm) D.T(U(um), Z(1.3), up(nm), 2, { al: 'c', b: 1 });
    }
    // níveis e pé-direito
    nivel(D, U(len + 1.3), Z(0), '±0,00 TERRENO'); nivel(D, U(-1.3), Z(PISO), '+0,15 PISO', -1); nivel(D, U(-1.3), Z(L1 - LAJE), '+' + br(L1 - LAJE) + ' FORRO', -1);
    nivel(D, U(len + 1.3), Z(L1), '+' + br(L1) + ' LAJE'); nivel(D, U(len + 1.3), Z(Hp), '+' + br(Hp) + ' PLATIBANDA');
    if (cortU.length > 1) { const um = (cortU[0] + cortU[1]) / 2 + 0.3; D.cota(U(um), Z(L1 - LAJE), U(um), Z(PISO), 0.01, '2,80', { h: 1.9 }); }
  }
  function fachada(D, M, ox, oy, k) {
    const { W, Hp, L1 } = M, U = u => ox + u * k, Z = z => oy + z * k, R = (u0, z0, u1, z1) => [[U(u0), Z(z0)], [U(u1), Z(z0)], [U(u1), Z(z1)], [U(u0), Z(z1)]];
    D.L(U(-1.8), Z(0), U(W + 2.6), Z(0), { w: 0.6, ly: 'TERRENO' });
    D.P(R(0, 0, W, Hp), { w: 0.5, ly: 'FACHADA', fill: '#f6f2ea' });
    D.P(R(0, 0, W, PISO), { w: 0.25, ly: 'FACHADA', fill: '#d6d6d6' });
    const fx = R(0, Hp - 0.45, W, Hp); D.P(fx, { w: 0.3, ly: 'FACHADA', fill: '#e4ddd0' }); D.hach(fx, 0, 0.09 * k, { ly: 'FACHADA', cor: '#b9ad97', w: 0.1 });
    D.L(U(0), Z(L1), U(W), Z(L1), { w: 0.13, ly: 'FACHADA', cor: '#999999' });
    M.ops.filter(p => p.o === 'h' && p.at <= 0.001).forEach(p => {
      if (p.t === 'J') {
        const z0 = PISO + p.pe, z1 = z0 + p.h; D.P(R(p.a, z0, p.a + p.w, z1), { w: 0.35, ly: 'FACHADA', fill: '#cfe2f3' });
        D.P(R(p.a + 0.05, z0 + 0.05, p.a + p.w - 0.05, z1 - 0.05), { w: 0.18, ly: 'FACHADA' });
        if (p.h > 1) D.L(U(p.a + p.w / 2), Z(z0 + 0.05), U(p.a + p.w / 2), Z(z1 - 0.05), { w: 0.18, ly: 'FACHADA' });
        D.P(R(p.a - 0.05, z0 - 0.06, p.a + p.w + 0.05, z0), { w: 0.2, ly: 'FACHADA', fill: '#bdbdbd' });
      } else if (p.t === 'P') {
        D.P(R(p.a, PISO, p.a + p.w, PISO + 2.1), { w: 0.35, ly: 'FACHADA', fill: '#a1887f' });
        for (let i = 1; i < 4; i++) D.L(U(p.a + 0.08), Z(PISO + i * 0.52), U(p.a + p.w - 0.08), Z(PISO + i * 0.52), { w: 0.13, ly: 'FACHADA', cor: '#5d4037' });
        D.C(U(p.a + p.w - 0.12), Z(PISO + 1.05), 0.03 * k, { w: 0.2, fill: '#333333' });
      }
    });
    // árvore para dar escala
    const tx = W + 1.4; D.P(R(tx - 0.06, 0, tx + 0.06, 1.7), { w: 0.2, fill: '#8d6e63', ly: 'ARVORE' });
    const cr = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, rr = (i % 2 ? 0.9 : 1.05); cr.push([U(tx + Math.cos(a) * rr), Z(2.55 + Math.sin(a) * rr * 0.95)]); }
    D.P(cr, { w: 0.25, fill: '#d8ecd2', cor: '#2e7d32', ly: 'ARVORE' });
  }
  function perspectiva(D, M, r, bx, by, bw, bh) {
    const { W, C, Hp } = M, Lw = r.lote.W || W + 2, Lp = r.lote.P || C + 8, x0 = r.casa.x0, y0 = r.casa.y0;
    const jan = M.ops.filter(o => o.t === 'J' && o.o === 'v'), esqN = jan.filter(o => o.at <= 0.001).length, dirN = jan.filter(o => o.at >= W - 0.001).length;
    const mir = dirN > esqN, c30 = Math.cos(Math.PI / 6), s30 = 0.5;
    const pr = (x, y, z) => { const xx = mir ? Lw - x : x; return [(xx - y) * c30, (xx + y) * s30 + z]; };
    const polys = [];
    const face = (pts3, fill, w = 0.3, cor) => polys.push({ p: pts3.map(q => pr(...q)), fill, w, cor });
    // terreno, calçada, vaga
    face([[0, 0, 0], [Lw, 0, 0], [Lw, Lp, 0], [0, Lp, 0]], '#e3efd9', 0.3, '#6b8f5e');
    face([[0, -2.5, 0], [Lw, -2.5, 0], [Lw, 0, 0], [0, 0, 0]], '#dcdcdc', 0.25);
    const va = vaga({ testada: Lw }, r, M);
    if (va) face([[va.x0, 0.2, 0], [va.x1, 0.2, 0], [va.x1, va.y1, 0], [va.x0, va.y1, 0]], '#c9c9c9', 0.2);
    // casa: lateral visível, frente, topo
    const lx = mir ? x0 + W : x0, xo = mir ? x0 : x0 + W;
    face([[lx, y0, 0], [lx, y0 + C, 0], [lx, y0 + C, Hp], [lx, y0, Hp]], '#ddd5c6', 0.35);
    face([[x0, y0, 0], [x0 + W, y0, 0], [x0 + W, y0, Hp], [x0, y0, Hp]], '#f4efe5', 0.35);
    face([[x0, y0, Hp], [x0 + W, y0, Hp], [x0 + W, y0 + C, Hp], [x0, y0 + C, Hp]], '#c9c9c9', 0.35);
    face([[x0 + EP, y0 + EP, Hp], [x0 + W - EP, y0 + EP, Hp], [x0 + W - EP, y0 + C - EP, Hp], [x0 + EP, y0 + C - EP, Hp]], '#b5b5b5', 0.18);
    face([[x0, y0, Hp - 0.45], [x0 + W, y0, Hp - 0.45], [x0 + W, y0, Hp], [x0, y0, Hp]], '#e4ddd0', 0.2);
    // aberturas
    M.ops.forEach(o => {
      if (o.t === 'V') return; const z0 = o.t === 'J' ? PISO + o.pe : PISO, z1 = o.t === 'J' ? z0 + o.h : PISO + 2.1, f = o.t === 'J' ? '#9fc3e3' : '#8d6e63';
      if (o.o === 'h' && o.at <= 0.001) face([[x0 + o.a, y0, z0], [x0 + o.a + o.w, y0, z0], [x0 + o.a + o.w, y0, z1], [x0 + o.a, y0, z1]], f, 0.25);
      else if (o.o === 'v' && Math.abs(x0 + o.at - lx) < 0.01) face([[lx, y0 + o.a, z0], [lx, y0 + o.a + o.w, z0], [lx, y0 + o.a + o.w, z1], [lx, y0 + o.a, z1]], f, 0.25);
    });
    void xo;
    // enquadra
    const all = polys.flatMap(q => q.p), mnx = Math.min(...all.map(p => p[0])), mxx = Math.max(...all.map(p => p[0])), mny = Math.min(...all.map(p => p[1])), mxy = Math.max(...all.map(p => p[1]));
    const s = Math.min(bw / (mxx - mnx), bh / (mxy - mny + 3)), ox = bx + (bw - (mxx - mnx) * s) / 2 - mnx * s, oy = by - mny * s;
    polys.forEach(q => D.P(q.p.map(([x, y]) => [ox + x * s, oy + y * s]), { w: q.w, fill: q.fill, cor: q.cor, ly: 'PERSPECTIVA' }));
    // árvore na calçada
    const ta = va && va.lado === 'dir' ? 0.8 : Lw - 0.8, tb = pr(ta, -1.9, 0), tt = pr(ta, -1.9, 2.2);
    D.L(ox + tb[0] * s, oy + tb[1] * s, ox + tt[0] * s, oy + tt[1] * s, { w: 0.6, cor: '#6d4c41', ly: 'PERSPECTIVA' });
    D.C(ox + tt[0] * s, oy + (tt[1] + 0.6) * s, 1.15 * s, { w: 0.25, fill: '#b9dcae', cor: '#2e7d32', ly: 'PERSPECTIVA' });
  }
  function folha3(d, M, r) {
    const D = new (window.__rv.Desenho)(); moldura(D);
    const { W, C, Hp } = M;
    const rowH = s => (Hp + 1.0) * 1000 / s + 26;
    const esc = escolhe([50, 75, 100, 125], s => { const k = 1000 / s; return (C + 3.6) * k <= 590 && ((2 * (W + 4.4) * k + 25 <= 590 && 2 * rowH(s) <= 548) || ((W + 4.4) * k <= 590 && 3 * rowH(s) <= 548)); }), k = 1000 / esc;
    const lado = 2 * (W + 4.4) * k + 25 <= 590 && 2 * rowH(esc) <= 548, rh = rowH(esc);
    const nr = lado ? 2 : 3, gap = Math.min(45, (548 - nr * rh) / nr), topY = 584 - (548 - nr * rh - (nr - 1) * gap) / 2;
    // linha 1: corte AA
    let base = topY - rh + 22;
    corte(D, M, 'A', 35 + (600 - C * k) / 2, base, k); titulo(D, 45, base - 15, 4, 'CORTE AA', `ESCALA 1:${esc}`);
    // linha 2: corte BB e fachada
    base = base - rh - gap;
    if (lado) {
      const cw = (W + 4.4) * k;
      corte(D, M, 'B', 35 + 20 + 1.8 * k, base, k); titulo(D, 45, base - 15, 5, 'CORTE BB', `ESCALA 1:${esc}`);
      fachada(D, M, 35 + 20 + cw + 25 + 1.8 * k, base, k); titulo(D, 35 + 20 + cw + 25, base - 15, 6, 'FACHADA FRONTAL', `ESCALA 1:${esc}`);
    } else {
      corte(D, M, 'B', 35 + (600 - W * k) / 2, base, k); titulo(D, 45, base - 15, 5, 'CORTE BB', `ESCALA 1:${esc}`);
      base = base - rh - gap; fachada(D, M, 35 + (600 - W * k) / 2, base, k); titulo(D, 45, base - 15, 6, 'FACHADA FRONTAL', `ESCALA 1:${esc}`);
    }
    const topo = carimbo(D, d, 'CORTES, FACHADA E PERSPECTIVA', '03/03', `1:${esc}`);
    // coluna: perspectiva e notas
    D.R(646, 584 - 190, 185, 190, { w: 0.35, ly: 'CARIMBO' }); D.T(648, 584 - 4.2, 'PERSPECTIVA (ILUSTRATIVA, SEM ESCALA)', 2, { cor: '#555555' });
    perspectiva(D, M, r, 652, 584 - 182, 173, 170);
    const notas = [['NOTAS'], ['Pé-direito de 2,80 m (mínimo 2,40 m).'], ['Laje pré-moldada de 10 cm.'], ['Telha fibrocimento 6 mm, i = 15%, com platibanda.'], ['Paredes de tijolo: 15 cm fora e 12 cm dentro.'], ['Piso das áreas molhadas 2 cm mais baixo.'], ['Calha e rufo em chapa galvanizada.'], ['Fachada sem cotas. Medidas em metros.']];
    const yN = D.tabela(646, 584 - 194, [185], notas, { rh: 5, h: 2.1 });
    void topo; void yN;
    return { D, esc };
  }

  // vaga descoberta no recuo da frente: [x0, x1, y1] em coordenadas do lote
  function vaga(d, r, M) {
    const g = r.garagem || {}, lw = +d.testada || r.lote.W || 0, y0 = r.casa.y0;
    if (!g.tem || g.coberta || y0 < 4.5 || !lw) return null;
    if (r.est) { const gw = Math.min(2.6, lw - 0.6), gx = r.ladoJanela === 'esq' ? lw - 0.3 - gw : 0.3; return { x0: gx, x1: gx + gw, y1: Math.min(5.15, y0 - 0.15), lado: r.ladoJanela === 'esq' ? 'dir' : 'esq' }; }
    const lado = g.lado || (r.casa.x0 >= lw - (r.casa.x0 + M.W) ? 'esq' : 'dir'), vw = Math.min(2.6 * Math.max(1, g.vagas || 1), lw - 0.6);
    const x0 = lado === 'dir' ? lw - 0.3 - vw : 0.3;
    return { x0, x1: x0 + vw, y1: Math.min(5.3, y0 - 0.3), lado };
  }
  // ---------- implantação (lote, calçada, recuos, confrontantes); com `so`, desenha dentro de D na área dada
  function implantacao(d, r, M, D, area, escalas) {
    const rv = window.__rv;
    const dd = { ...d, calcada: d.calcada || 2.5, tipo: 'terrea', area_casa: +(M.W * M.C).toFixed(2), garagem: r.garagem?.tem ? (r.garagem.coberta ? 'coberta' : 'descoberta') : 'nao', vagas: r.garagem?.vagas || 1, _casa: { largura: M.W, comprimento: M.C, x0: r.casa.x0, y0: r.casa.y0, area: M.W * M.C }, _folha: '01/01', _amb: M.amb.slice(0, 13) };
    const va = vaga(d, r, M);
    if (r.est) dd.lado_janela = r.ladoJanela;
    else {
      dd.rec_frente = r.rec.frente; dd.rec_esq = r.rec.esq >= 1.5 ? 1.5 : 0; dd.rec_dir = r.rec.dir >= 1.5 ? 1.5 : 0; dd.rec_fundo = r.rec.fundo >= 1.5 ? 1.5 : 0;
      dd.lado_garagem = va ? va.lado : (r.casa.x0 >= (+d.testada || 0) - (r.casa.x0 + M.W) ? 'esq' : 'dir');
    }
    const o = rv.calc(dd); o.alertas = (r.confere || []).slice(0, 6);
    if (o.L) o.permDisp = r.quadro.perm / 100 * o.L.area;
    if (D) Object.assign(o, { D, so: true, semMancha: true, area, escalas, confOff: 27 });
    const res = rv.folha(dd, o);
    if (va && !r.est && o.T) { // vaga descoberta na frente
      const T = o.T, p0 = T([va.x0, 0.3]), p1 = T([va.x1, va.y1]);
      res.D.R(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1], { w: 0.25, ly: 'GARAGEM', dash: [2, 1] });
      const c = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      res.D.T(c[0], c[1] + 1.2, (r.garagem.vagas > 1 ? r.garagem.vagas + ' VAGAS' : 'VAGA'), 2.2, { al: 'c', b: 1 }); res.D.T(c[0], c[1] - 2.2, r.garagem.grama ? 'placas + grama' : 'descoberta', 1.8, { al: 'c', cor: r.garagem.grama ? '#2e8b57' : '#111111' });
    }
    return { D: res.D, esc: res.esc, o, dd };
  }
  // posição dos cortes: longe das paredes de dentro e, se der, passando por uma janela de fora
  function posCortes(M) {
    const { W, C } = M;
    const longe = (alvo, max, o, oj) => { let best = alvo, bd = -1; for (let t = max * 0.25; t <= max * 0.75; t += 0.05) { const dm = Math.min(0.6, ...M.internas.filter(e => e.o === o).map(e => Math.abs(e.at - t)).concat([9])) + (M.ops.some(p => p.o === oj && p.fora && p.t === 'J' && t > p.a + 0.1 && t < p.a + p.w - 0.1) ? 0.5 : 0); if (dm > bd + 0.05 || (Math.abs(dm - bd) <= 0.05 && Math.abs(t - alvo) < Math.abs(best - alvo))) { bd = dm; best = t; } } return s5(best); };
    M.xa = longe(W / 2, W, 'v', 'h'); M.yb = longe(C * 0.45, C, 'h', 'v');
  }

  // ---------- folha única A1 (padrão dos projetos aprovados em Rio Verde):
  // planta baixa dentro do lote (implantação) à esquerda; cortes, fachada, cobertura e 3D no meio;
  // esquadrias, notas, situação, áreas e carimbo na coluna da direita.
  function folhaUnica(d, r, M) {
    const rv = window.__rv, D = new rv.Desenho(); moldura(D);
    const { W, C, Hp } = M;
    posCortes(M);
    // 1) escala da planta: o lote inteiro com a calçada, de 1:75 para cima
    const L0 = rv.lote({ ...d, fundo: d.fundo || d.testada, lado_dir: d.lado_dir || d.lado_esq }), calc = +d.calcada || 2.5;
    const bx = L0 ? Math.max(...L0.P.map(p => p[0])) : W + 6, by = L0 ? Math.max(...L0.P.map(p => p[1])) : C + 10;
    const lw = bx + 9, lh = by + calc + 9, Y0 = 22, Y1 = 578, HT = Y1 - Y0;
    const escP = [75, 100, 125, 150, 200, 250, 300].find(s => lh * 1000 / s <= HT - 8 && lw * 1000 / s <= 330) || 300;
    const WL = Math.max(190, Math.min(330, lw * 1000 / escP + 4));
    const im = implantacao(d, r, M, D, { x: 33, y: Y0, w: WL, h: HT - 8 }, [escP]);
    const k = im.o.k || 1000 / escP;
    if (im.o.T) {
      const [ox, oy] = im.o.T([r.casa.x0, r.casa.y0]);
      planta(D, M, ox, oy, k, M.xa, M.yb);
    }
    titulo(D, 35, Y1 - 4, 1, 'PLANTA BAIXA E IMPLANTAÇÃO', `ESCALA 1:${im.esc}   ·   ÁREA CONSTRUÍDA: ${br(W * C)} m²`);
    // 2) cortes, fachada, cobertura e 3D na faixa do meio
    const XR = 33 + WL + 14, WR = 640 - XR;
    const rowH = k2 => (Hp + 0.4) * k2 + 3 + 0.5 * k2 + 22;
    const cabe = s => {
      const k2 = 1000 / s, wA = (C + 3.6) * k2 + 48, wB = (W + 3.6) * k2 + 48, wF = (W + 4.4) * k2 + 8;
      if (wA > WR || wB > WR) return null;
      const lado = wB + wF + 8 <= WR, n = lado ? 2 : 3, hb = HT - n * (rowH(k2) + 8);
      return hb >= 150 ? { s, k2, lado, n, hb } : null;
    };
    const L = [50, 75, 100, 125, 150].map(cabe).find(Boolean) || { s: 150, k2: 1000 / 150, lado: false, n: 3, hb: Math.max(120, HT - 3 * (rowH(1000 / 150) + 8)) };
    const k2 = L.k2; let yt = Y1, n = 2;
    const linha = (fn) => { const base = yt - (Hp + 0.4) * k2 - 3; fn(base); yt = base - 0.5 * k2 - 22 - 8; };
    linha(base => { corte(D, M, 'A', XR + 25 + 1.8 * k2, base, k2); titulo(D, XR, base - 15, n++, 'CORTE AA', `ESCALA 1:${L.s}`); });
    if (L.lado) {
      linha(base => {
        const wB = (W + 3.6) * k2 + 48;
        corte(D, M, 'B', XR + 25 + 1.8 * k2, base, k2); titulo(D, XR, base - 15, n++, 'CORTE BB', `ESCALA 1:${L.s}`);
        fachada(D, M, XR + wB + 8 + 1.8 * k2, base, k2); titulo(D, XR + wB + 8, base - 15, n++, 'FACHADA FRONTAL', `ESCALA 1:${L.s}`);
      });
    } else {
      linha(base => { corte(D, M, 'B', XR + 25 + 1.8 * k2, base, k2); titulo(D, XR, base - 15, n++, 'CORTE BB', `ESCALA 1:${L.s}`); });
      linha(base => { fachada(D, M, XR + 1.8 * k2 + 4, base, k2); titulo(D, XR, base - 15, n++, 'FACHADA FRONTAL', `ESCALA 1:${L.s}`); });
    }
    // última linha: cobertura e perspectiva lado a lado
    const hb = yt - Y0, wc = Math.min(WR * 0.46, 150);
    const esc3 = escolhe([75, 100, 125, 150, 200, 250, 300], s => W * 1000 / s <= wc - 12 && C * 1000 / s + 30 <= hb - 6), k3 = 1000 / esc3;
    const cy0 = Y0 + 22, cox = XR + (wc - W * k3) / 2;
    cobertura(D, M, cox, cy0 + Math.max(0, (hb - 36 - C * k3) / 2), k3);
    titulo(D, XR, Y0 + 9, n++, 'COBERTURA', `ESCALA 1:${esc3}`);
    const px = XR + wc + 8, pw = 640 - px;
    D.R(px, Y0, pw, hb - 4, { w: 0.25, ly: 'PERSPECTIVA', cor: '#999999' });
    D.T(px + 2, Y0 + hb - 8, 'PERSPECTIVA (ILUSTRATIVA, SEM ESCALA)', 2, { cor: '#555555' });
    perspectiva(D, M, r, px + 4, Y0 + 6, pw - 8, hb - 20);
    // 3) coluna da direita
    const escs = [...new Set([im.esc, L.s, esc3])].map(s => '1:' + s).join(' · ');
    colunaDireita(D, d, M, im.o, escs);
    return { D, esc: im.esc };
  }
  function colunaDireita(D, d, M, o, escs) {
    const rv = window.__rv, x = 646, w = 185, Lt = o.L;
    // de baixo para cima: marca, escala/data/folha, assinaturas, obra, proprietário, endereço, índices, áreas, situação, aprovação
    let y = 10;
    const cx = (h, tit, linhas, op = {}) => { D.R(x, y, w, h, { w: 0.35, ly: 'CARIMBO' }); if (tit) D.T(x + 2, y + h - 3.4, tit, 1.9, { cor: '#555555' }); (linhas || []).forEach((t, i) => D.T(x + 2, y + h - 7.8 - i * (op.lh || 4.2), t, op.h || 2.6, { b: op.b })); y += h; };
    rv.marca(D, x, y, w, 22, 'PLANTA, CORTES, FACHADA E 3D'); y += 22;
    const hoje = new Date(), dt = `${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}/${hoje.getFullYear()}`;
    D.R(x, y, w, 13, { w: 0.35, ly: 'CARIMBO' });
    [[0, 'ESCALAS', escs, 2.2], [70, 'DATA', dt, 2.8], [112, 'FOLHA', '01/01', 2.8], [148, 'FORMATO', 'A1', 2.8]].forEach(([dx, a, b, h]) => { if (dx) D.L(x + dx, y, x + dx, y + 13, { w: 0.18, ly: 'CARIMBO' }); D.T(x + dx + 2, y + 9.4, a, 1.9, { cor: '#555555' }); D.T(x + dx + 2, y + 3.2, b, h, { b: 1 }); });
    y += 13;
    cx(14, 'PROPRIETÁRIO', ['', '______________________________  (assinatura)'], { h: 2.3 });
    const resp = d.resp || {};
    cx(26, 'RESPONSÁVEL TÉCNICO', [up(resp.nome), resp.reg || 'CREA:', 'ART nº:', '______________________________  (assinatura)'], { h: 2.3 });
    cx(12, 'OBRA', ['RESIDÊNCIA UNIFAMILIAR TÉRREA'], { b: 1 });
    cx(16, 'PROPRIETÁRIO(S)', [up(d.proprietario), d.cpf ? 'CPF: ' + d.cpf : 'CPF:']);
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd. ' + d.quadra : '', d.lote ? 'Lt. ' + d.lote : ''].filter(Boolean).join(', ');
    cx(16, 'ENDEREÇO', [up(end).slice(0, 70), up([d.bairro, 'RIO VERDE - GO'].filter(Boolean).join(' - '))]);
    const zona = (rv.ZONAS || {})[d.zona] || 'Não informada', rh = 4.4;
    const idx = [['Índice (' + zona + ')', 'Permitido', 'Projeto', 'Situação'],
      ['Ocupação', `${br(o.idx.to, 0)}%`, Lt ? `${br(o.to, 1)}%` : '-', Lt ? (o.to <= o.idx.to ? 'OK' : 'VER') : '-'],
      ['Aproveitamento', br(o.idx.ca, 1), Lt ? br(o.ca) : '-', Lt ? (o.ca <= o.idx.ca ? 'OK' : 'VER') : '-'],
      ['Permeabilidade', `${br(o.idx.perm, 0)}%`, Lt ? `${br(Math.max(0, o.permDisp) / Lt.area * 100, 1)}%` : '-', Lt ? (o.permDisp >= o.permMin ? 'OK' : 'VER') : '-'],
      ['Recuo frontal', `${br(rv.RV.recF)} m`, `${br(o.rc.f)} m`, o.rc.f >= rv.RV.recF ? 'OK' : 'VER']];
    y += idx.length * rh; D.tabela(x, y, [60, 40, 40, 45], idx, { rh, h: 2 });
    const ar = Lt ? [['QUADRO DE ÁREAS', ''], ['Área do terreno', `${br(Lt.area)} m²`], ['Área construída', `${br(M.W * M.C)} m²`], ['Área permeável mínima', `${br(o.permMin)} m²`], ['Caixa de recarga', `${br(o.recarga)} m³`], ['Taxa de ocupação', `${br(o.to, 1)}%`]] : [['QUADRO DE ÁREAS', ''], ['Área do terreno', '-']];
    y += ar.length * rh; D.tabela(x, y, [118, 67], ar, { rh, h: 2 });
    D.R(x, y, w, 80, { w: 0.35, ly: 'CARIMBO' }); D.T(x + 2, y + 76.6, 'PLANTA DE SITUAÇÃO (SEM ESCALA)', 1.9, { cor: '#555555' });
    rv.situacao(D, x + w / 2 + 8, y + 34, d, Lt); y += 80;
    const yAp = y; y += 40; // aprovação: desenhada no fim, ocupando o espaço que sobrar
    // de cima para baixo: esquadrias, legenda e notas, até encostar no carimbo
    let yt = 584;
    const rows = [['Cód.', 'Tipo', 'L x A (m)', 'Peitoril', 'Qt.']].concat(M.gl.map(g => [g.cod, g.tipo, `${br(g.w)} x ${br(g.h)}`, g.t === 'J' ? br(g.pe) : '-', String(g.n)]));
    const nE = Math.max(2, Math.min(rows.length, Math.floor((yt - y - 6 - 60) / 4.4)));
    yt = D.tabela(x, yt, [16, 82, 38, 26, 23], rows.slice(0, nE), { titulo: 'QUADRO DE ESQUADRIAS', rh: 4.4, h: 2 }) - 2;
    const notas = [['NOTAS'], ['Paredes de tijolo: 15 cm fora e 12 cm dentro.'], ['Pé-direito 2,80 m. Laje pré-moldada 10 cm.'], ['Telha fibrocimento 6 mm, i = 15%, com platibanda.'], ['Piso cerâmico e 2 cm mais baixo nas áreas molhadas.'], ['Linha vermelha: posição dos cortes. Medidas em metros.'], ['Caixa de recarga: 1 m³ para cada 200 m² cobertos.'], ['Calçada só na largura do lote, sem desnível.'], ['Rampa só na linha do meio-fio, nunca na calçada.'], ['Calçada: i transversal 2% a 5%, piso antiderrapante.'], ['Faixa livre de 1,20 m (NBR 9050).'], ['Plantio da árvore conforme IN nº 001/2021.'], ['Conferir a zona na Certidão de Uso do Solo.']];
    const nN = Math.max(1, Math.min(notas.length, Math.floor((yt - y - 2) / 4.2)));
    yt = D.tabela(x, yt, [185], notas.slice(0, nN), { rh: 4.2, h: 1.9 }) - 2;
    D.R(x, yAp, w, Math.max(40, yt - yAp), { w: 0.35, ly: 'CARIMBO' }); D.T(x + 2, Math.max(yAp + 40, yt) - 3.4, 'APROVAÇÃO DA PREFEITURA', 1.9, { cor: '#555555' });
  }

  function gerar(d, r) {
    if (!window.__rv || !r) return null;
    const M = modelo(d, r);
    const f = folhaUnica(d, r, M);
    return { M, folhas: [{ D: f.D, titulo: 'Folha única A1 · Planta, cortes, fachada e 3D', esc: f.esc }] };
  }
  const api = { gerar, modelo };
  if (typeof window !== 'undefined') window.__completo = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
